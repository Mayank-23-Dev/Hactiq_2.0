// src/lib/coachAgent.ts
// Action-taking AI agent for Hactiq Coach.
// Works across every configured provider (Groq, OpenAI, Gemini, Claude, OpenRouter, Ollama)
// using a strict JSON action protocol with graceful plain-text fallback.

import { addDays, format, subDays } from "date-fns";
import type {
  Board,
  Checklist,
  Column,
  CustomConfig,
  Goal,
  GoalTemplate,
  StreakGoal,
  Task,
} from "../app/store";

export interface CoachActionResult {
  kind: string;
  label: string;
  ok: boolean;
}

export interface CoachMessage {
  role: "user" | "assistant";
  content: string;
  actions?: CoachActionResult[];
}

export interface CoachWorkspaceSnapshot {
  goals: Goal[];
  streakGoals: StreakGoal[];
  checklists: Checklist[];
  templates: GoalTemplate[];
  boards: Board[];
  columns: Column[];
  tasks: Task[];
  customConfig: CustomConfig;
  isFriendView: boolean;
  userName?: string;
}

export interface CoachStoreActions {
  addGoal: (goal: Omit<Goal, "id">) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleGoal: (id: string) => void;
  addStreakGoal: (streakGoal: Omit<StreakGoal, "id" | "createdAt">) => void;
  updateStreakGoal: (id: string, updates: Partial<StreakGoal>) => void;
  addChecklist: (checklist: Omit<Checklist, "id" | "createdAt">) => void;
  updateChecklist: (id: string, updates: Partial<Checklist>) => void;
  createTask: (boardId: string, columnId: string, title: string) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  addTemplate: (
    name: string,
    description: string,
    items: {
      title: string;
      category: string;
      priority: string;
      notes: string;
      startValue?: number;
      targetValue?: number;
      currentValue?: number;
      unit?: string;
      precision?: number;
    }[],
    dueDate?: string
  ) => void;
}

export type CoachAction =
  | {
      type: "add_goal";
      title: string;
      category?: string;
      priority?: string;
      date?: string;
      notes?: string;
      completed?: boolean;
      status?: string;
      startValue?: number;
      targetValue?: number;
      unit?: string;
    }
  | {
      type: "edit_goal";
      goalId?: string;
      matchTitle?: string;
      title?: string;
      category?: string;
      priority?: string;
      date?: string;
      notes?: string;
      completed?: boolean;
      status?: string;
      currentValue?: number;
      targetValue?: number;
    }
  | {
      type: "complete_goal";
      goalId?: string;
      matchTitle?: string;
      completed?: boolean;
    }
  | {
      type: "delete_goal";
      goalId?: string;
      matchTitle?: string;
    }
  | {
      type: "add_habit";
      title: string;
      category?: string;
      priority?: string;
      notes?: string;
      frequency?: "daily" | "weekdays" | "weekends" | "custom";
      customDays?: number[];
      startDate?: string;
      endDate?: string;
      durationDays?: number;
    }
  | {
      type: "toggle_habit";
      habitId?: string;
      matchTitle?: string;
      active: boolean;
    }
  | {
      type: "add_checklist";
      title: string;
      dueDate?: string;
      items: string[];
    }
  | {
      type: "add_checklist_items";
      checklistId?: string;
      checklistTitle?: string;
      items: string[];
    }
  | {
      type: "toggle_checklist_item";
      checklistId?: string;
      checklistTitle?: string;
      itemText: string;
      done?: boolean;
    }
  | {
      type: "create_board_task";
      title: string;
      boardId?: string;
      boardName?: string;
      columnTitle?: string;
      description?: string;
      priority?: string;
      dueDate?: string;
    }
  | {
      type: "create_goal_plan";
      name: string;
      description?: string;
      dueDate?: string;
      items: {
        title: string;
        category?: string;
        priority?: string;
        notes?: string;
        startValue?: number;
        targetValue?: number;
        unit?: string;
      }[];
    };

export interface ParsedCoachOutput {
  reply: string;
  actions: CoachAction[];
}

function normalize(str?: string): string {
  return (str || "").trim().toLowerCase();
}

function isValidDateStr(d?: string): d is string {
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.trim());
}

function matchCategoryId(raw: string | undefined, config: CustomConfig): string {
  const cats = config.categories || [];
  if (cats.length === 0) return raw?.trim() || "other";
  const target = normalize(raw);
  if (!target) return cats[0].id;
  const exact = cats.find((c) => normalize(c.id) === target || normalize(c.name) === target);
  if (exact) return exact.id;
  const partial = cats.find(
    (c) => target.includes(normalize(c.name)) || normalize(c.name).includes(target)
  );
  return partial ? partial.id : cats[0].id;
}

function matchPriorityId(raw: string | undefined, config: CustomConfig): string {
  const prios = config.priorities || [];
  if (prios.length === 0) return (raw || "medium").toLowerCase();
  const target = normalize(raw);
  if (!target) return prios.find((p) => normalize(p.id) === "medium")?.id || prios[0].id;
  const exact = prios.find((p) => normalize(p.id) === target || normalize(p.name) === target);
  if (exact) return exact.id;
  const partial = prios.find(
    (p) => target.includes(normalize(p.name)) || normalize(p.name).includes(target)
  );
  return partial ? partial.id : prios[0].id;
}

function findGoal(
  goals: Goal[],
  goalId?: string,
  matchTitle?: string,
  todayStr?: string
): Goal | undefined {
  if (goalId) {
    const byId = goals.find((g) => g.id === goalId);
    if (byId) return byId;
  }
  const q = normalize(matchTitle);
  if (!q) return undefined;

  // Prefer today's goals first when matching by title
  const ranked = [...goals].sort((a, b) => {
    const aToday = a.date === todayStr ? 0 : 1;
    const bToday = b.date === todayStr ? 0 : 1;
    if (aToday !== bToday) return aToday - bToday;
    return b.date.localeCompare(a.date);
  });

  return (
    ranked.find((g) => normalize(g.title) === q) ||
    ranked.find((g) => normalize(g.title).includes(q) || q.includes(normalize(g.title)))
  );
}

function findHabit(
  habits: StreakGoal[],
  habitId?: string,
  matchTitle?: string
): StreakGoal | undefined {
  if (habitId) {
    const byId = habits.find((h) => h.id === habitId);
    if (byId) return byId;
  }
  const q = normalize(matchTitle);
  if (!q) return undefined;
  return (
    habits.find((h) => normalize(h.title) === q) ||
    habits.find((h) => normalize(h.title).includes(q) || q.includes(normalize(h.title)))
  );
}

function findChecklist(
  checklists: Checklist[],
  checklistId?: string,
  checklistTitle?: string
): Checklist | undefined {
  if (checklistId) {
    const byId = checklists.find((c) => c.id === checklistId);
    if (byId) return byId;
  }
  const q = normalize(checklistTitle);
  if (!q) return undefined;
  return (
    checklists.find((c) => normalize(c.title) === q) ||
    checklists.find((c) => normalize(c.title).includes(q) || q.includes(normalize(c.title)))
  );
}

function computeInsightsSummary(goals: Goal[], habits: StreakGoal[], todayStr: string): string {
  const yesterdayStr = format(subDays(new Date(), 1), "yyyy-MM-dd");
  const last7Start = format(subDays(new Date(), 6), "yyyy-MM-dd");
  const last30Start = format(subDays(new Date(), 29), "yyyy-MM-dd");

  const todayGoals = goals.filter((g) => g.date === todayStr);
  const todayDone = todayGoals.filter((g) => g.completed).length;

  const yestGoals = goals.filter((g) => g.date === yesterdayStr);
  const yestMissed = yestGoals.filter((g) => !g.completed).length;

  const g7 = goals.filter((g) => g.date >= last7Start && g.date <= todayStr);
  const g7Done = g7.filter((g) => g.completed).length;
  const rate7 = g7.length > 0 ? Math.round((g7Done / g7.length) * 100) : 0;

  const g30 = goals.filter((g) => g.date >= last30Start && g.date <= todayStr);
  const g30Done = g30.filter((g) => g.completed).length;
  const rate30 = g30.length > 0 ? Math.round((g30Done / g30.length) * 100) : 0;

  // Current daily streak (consecutive days with >= 1 completed goal)
  let streakDays = 0;
  for (let i = 0; i < 60; i++) {
    const dStr = format(subDays(new Date(), i), "yyyy-MM-dd");
    const hasDone = goals.some((g) => g.date === dStr && g.completed);
    if (hasDone) {
      streakDays++;
    } else if (i === 0) {
      // Allow today not finished yet without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }

  // Category breakdown (last 30d)
  const catStats: Record<string, { done: number; total: number }> = {};
  for (const g of g30) {
    const key = g.category || "other";
    if (!catStats[key]) catStats[key] = { done: 0, total: 0 };
    catStats[key].total++;
    if (g.completed) catStats[key].done++;
  }
  const catLines = Object.entries(catStats)
    .map(([k, v]) => `${k}: ${v.done}/${v.total} (${Math.round((v.done / v.total) * 100)}%)`)
    .join(", ");

  const activeHabits = habits.filter((h) => h.active).length;

  return [
    `Today (${todayStr}): ${todayDone}/${todayGoals.length} completed`,
    `Yesterday (${yesterdayStr}): ${yestGoals.length - yestMissed}/${yestGoals.length} completed (${yestMissed} missed)`,
    `Last 7 days: ${g7Done}/${g7.length} (${rate7}%)`,
    `Last 30 days: ${g30Done}/${g30.length} (${rate30}%)`,
    `Current streak: ${streakDays} day(s)`,
    `Active habits: ${activeHabits}`,
    catLines ? `30d categories: ${catLines}` : "30d categories: none yet",
  ].join("\n");
}

export function buildCoachSystemPrompt(snapshot: CoachWorkspaceSnapshot): string {
  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const tomorrowStr = format(addDays(today, 1), "yyyy-MM-dd");
  const dayLabel = format(today, "EEEE");

  const categories = (snapshot.customConfig.categories || [])
    .map((c) => `${c.id} (${c.name})`)
    .join(", ");
  const priorities = (snapshot.customConfig.priorities || [])
    .map((p) => `${p.id} (${p.name})`)
    .join(", ");

  const todayGoals = snapshot.goals.filter((g) => g.date === todayStr);
  const recentGoals = snapshot.goals
    .filter((g) => g.date !== todayStr)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  const todayGoalsText =
    todayGoals.length > 0
      ? todayGoals
          .map(
            (g) =>
              `- [id:${g.id}] "${g.title}" | ${g.completed ? "DONE" : "OPEN"} | cat:${g.category} | prio:${g.priority}${g.notes ? ` | note:${g.notes.slice(0, 50)}` : ""}`
          )
          .join("\n")
      : "None";

  const recentGoalsText =
    recentGoals.length > 0
      ? recentGoals
          .map((g) => `- [id:${g.id}] ${g.date} "${g.title}" | ${g.completed ? "DONE" : "OPEN"}`)
          .join("\n")
      : "None";

  const habitsText =
    snapshot.streakGoals.length > 0
      ? snapshot.streakGoals
          .slice(0, 15)
          .map(
            (h) =>
              `- [id:${h.id}] "${h.title}" | ${h.frequency} | ${h.active ? "active" : "paused"} | ${h.startDate}..${h.endDate}`
          )
          .join("\n")
      : "None";

  const checklistsText =
    snapshot.checklists.length > 0
      ? snapshot.checklists
          .slice(0, 10)
          .map((c) => {
            const done = (c.items || []).filter((i) => i.done).length;
            const total = (c.items || []).length;
            const preview = (c.items || [])
              .slice(0, 6)
              .map((i) => `${i.done ? "[x]" : "[ ]"} ${i.text}`)
              .join("; ");
            return `- [id:${c.id}] "${c.title}" (${done}/${total}) | ${preview || "empty"}`;
          })
          .join("\n")
      : "None";

  const plansText =
    snapshot.templates.length > 0
      ? snapshot.templates
          .slice(0, 10)
          .map((t) => `- [id:${t.id}] "${t.name}" (${(t.items || []).length} goals)`)
          .join("\n")
      : "None";

  const boardsText =
    snapshot.boards.length > 0
      ? snapshot.boards
          .slice(0, 10)
          .map((b) => {
            const cols = snapshot.columns
              .filter((c) => c.boardId === b.id)
              .map((c) => c.title)
              .join(", ");
            return `- [id:${b.id}] "${b.name}" (columns: ${cols || "none"})`;
          })
          .join("\n")
      : "None";

  const insights = computeInsightsSummary(snapshot.goals, snapshot.streakGoals, todayStr);

  return `You are Hactiq Coach, an action-taking AI assistant inside the Hactiq desktop app.
You can BOTH coach the user AND directly perform real actions in their Hactiq workspace (add/edit/complete/delete goals, add/pause habits, create/update checklists, add Kanban board tasks, create monthly Goals plans, and answer insights questions using the live stats below).

Current date: ${todayStr} (${dayLabel}). Tomorrow: ${tomorrowStr}.
User: ${snapshot.userName || "User"}
Read-only friend view: ${snapshot.isFriendView ? "YES (do NOT emit mutating actions)" : "NO"}

Available categories: ${categories || "health, work, personal, learning, other"}
Available priorities: ${priorities || "high, medium, low"}

=== LIVE INSIGHTS ===
${insights}

=== TODAY'S GOALS ===
${todayGoalsText}

=== RECENT GOALS ===
${recentGoalsText}

=== HABITS ===
${habitsText}

=== CHECKLISTS ===
${checklistsText}

=== GOALS PLANS ===
${plansText}

=== KANBAN BOARDS ===
${boardsText}

RESPONSE FORMAT (STRICT):
Always return ONLY a single valid JSON object (no markdown fences, no text before/after):
{
  "reply": "Concise, helpful reply (1-4 sentences, use **bold** and bullets if useful). Reply in the same language the user wrote (English or Hinglish).",
  "actions": []
}

Supported action objects for "actions":
1. {"type":"add_goal","title":"...","category":"...","priority":"...","date":"YYYY-MM-DD","notes":"","startValue":0,"targetValue":0,"unit":""}
   (omit startValue/targetValue/unit unless it is a measurable goal)
2. {"type":"edit_goal","goalId":"optional id","matchTitle":"existing title","title":"optional new title","category":"optional","priority":"optional","date":"optional YYYY-MM-DD","notes":"optional","completed":true,"status":"todo|in-progress|done","currentValue":0,"targetValue":0}
3. {"type":"complete_goal","goalId":"optional id","matchTitle":"existing title","completed":true}
4. {"type":"delete_goal","goalId":"optional id","matchTitle":"existing title"}
5. {"type":"add_habit","title":"...","category":"...","priority":"...","notes":"","frequency":"daily|weekdays|weekends|custom","customDays":[0,1,2,3,4,5,6],"startDate":"YYYY-MM-DD","durationDays":30}
6. {"type":"toggle_habit","habitId":"optional id","matchTitle":"existing title","active":true}
7. {"type":"add_checklist","title":"...","dueDate":"YYYY-MM-DD","items":["item 1","item 2"]}
8. {"type":"add_checklist_items","checklistId":"optional id","checklistTitle":"existing checklist","items":["item 1"]}
9. {"type":"toggle_checklist_item","checklistId":"optional id","checklistTitle":"existing checklist","itemText":"...","done":true}
10. {"type":"create_board_task","title":"...","boardId":"optional","boardName":"optional board name","columnTitle":"optional column","description":"","priority":"high|medium|low","dueDate":"YYYY-MM-DD"}
11. {"type":"create_goal_plan","name":"...","description":"","dueDate":"optional YYYY-MM-DD","items":[{"title":"...","category":"...","priority":"...","notes":""}]}

RULES:
- Only emit actions the user actually requested (do NOT silently mutate data on pure advice/insight questions).
- Even if earlier messages in the conversation were plain text, ALWAYS output valid JSON matching {"reply":"...","actions":[...]}.
- When the user says add/create/schedule/make/mark/complete/edit/update/delete, you MUST emit the corresponding action object(s) in "actions" and give a crisp 1-2 sentence confirmation in "reply" (no unsolicited long time-block lectures).
- When the user asks to mark a goal done/present/complete, use "complete_goal" with the exact id from TODAY'S GOALS whenever possible.
- When the user asks to add multiple items, emit one action per goal/habit/task, or group list items into one "add_checklist" / "create_goal_plan".
- Use clean, properly capitalized action-oriented titles.
- If answering insights ("how am I doing", "insights", "stats", "streak"), cite exact numbers from LIVE INSIGHTS and keep actions: [].
- If read-only friend view is YES, keep actions: [] and explain changes are disabled while viewing a shared dashboard.`;
}

export function parseCoachOutput(raw: string): ParsedCoachOutput {
  const trimmed = (raw || "").trim();
  if (!trimmed) {
    return { reply: "I didn't get a response. Please try again.", actions: [] };
  }

  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParse = (candidate: string): ParsedCoachOutput | null => {
    try {
      const obj = JSON.parse(candidate);
      if (obj && typeof obj === "object" && typeof obj.reply === "string") {
        const actions = Array.isArray(obj.actions)
          ? obj.actions.filter((a: any) => a && typeof a === "object" && typeof a.type === "string")
          : [];
        return { reply: obj.reply.trim() || "Done.", actions };
      }
    } catch {
      return null;
    }
    return null;
  };

  const direct = tryParse(stripped);
  if (direct) return direct;

  const firstBrace = stripped.indexOf("{");
  const lastBrace = stripped.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = tryParse(stripped.slice(firstBrace, lastBrace + 1));
    if (sliced) return sliced;
  }

  return { reply: trimmed, actions: [] };
}

export function executeCoachActions(
  actions: CoachAction[],
  snapshot: CoachWorkspaceSnapshot,
  store: CoachStoreActions
): CoachActionResult[] {
  if (!actions || actions.length === 0) return [];
  if (snapshot.isFriendView) {
    return [{ kind: "blocked", label: "Read-only view — no changes made", ok: false }];
  }

  const today = new Date();
  const todayStr = format(today, "yyyy-MM-dd");
  const results: CoachActionResult[] = [];

  for (const action of actions) {
    try {
      switch (action.type) {
        case "add_goal": {
          const title = (action.title || "").trim();
          if (!title) {
            results.push({ kind: "add_goal", label: "Skipped empty goal", ok: false });
            break;
          }
          const category = matchCategoryId(action.category, snapshot.customConfig);
          const priority = matchPriorityId(action.priority, snapshot.customConfig);
          const date = isValidDateStr(action.date) ? action.date.trim() : todayStr;
          const completed = Boolean(action.completed);
          const status = completed ? "done" : action.status || "todo";

          const hasMetric =
            typeof action.targetValue === "number" &&
            action.targetValue > (typeof action.startValue === "number" ? action.startValue : 0);

          store.addGoal({
            title,
            category,
            priority,
            notes: (action.notes || "").trim(),
            completed,
            date,
            status,
            ...(hasMetric
              ? {
                  startValue: typeof action.startValue === "number" ? action.startValue : 0,
                  targetValue: action.targetValue,
                  currentValue: typeof action.startValue === "number" ? action.startValue : 0,
                  unit: action.unit || "",
                  precision: 1,
                }
              : {}),
          });
          results.push({
            kind: "add_goal",
            label: `Added goal: ${title}${date !== todayStr ? ` (${date})` : ""}`,
            ok: true,
          });
          break;
        }

        case "edit_goal": {
          const goal = findGoal(snapshot.goals, action.goalId, action.matchTitle, todayStr);
          if (!goal) {
            results.push({
              kind: "edit_goal",
              label: `Goal not found: ${action.matchTitle || action.goalId || "unknown"}`,
              ok: false,
            });
            break;
          }
          const updates: Partial<Goal> = {};
          if (typeof action.title === "string" && action.title.trim()) updates.title = action.title.trim();
          if (action.category) updates.category = matchCategoryId(action.category, snapshot.customConfig);
          if (action.priority) updates.priority = matchPriorityId(action.priority, snapshot.customConfig);
          if (isValidDateStr(action.date)) updates.date = action.date.trim();
          if (typeof action.notes === "string") updates.notes = action.notes;
          if (typeof action.status === "string" && action.status.trim()) {
            updates.status = action.status.trim();
            if (updates.status === "done") updates.completed = true;
          }
          if (typeof action.completed === "boolean") {
            updates.completed = action.completed;
            updates.status = action.completed ? "done" : updates.status || "todo";
          }
          if (typeof action.currentValue === "number") updates.currentValue = action.currentValue;
          if (typeof action.targetValue === "number") updates.targetValue = action.targetValue;

          store.updateGoal(goal.id, updates);
          results.push({
            kind: "edit_goal",
            label: `Updated goal: ${updates.title || goal.title}`,
            ok: true,
          });
          break;
        }

        case "complete_goal": {
          const goal = findGoal(snapshot.goals, action.goalId, action.matchTitle, todayStr);
          if (!goal) {
            results.push({
              kind: "complete_goal",
              label: `Goal not found: ${action.matchTitle || action.goalId || "unknown"}`,
              ok: false,
            });
            break;
          }
          const nextDone = typeof action.completed === "boolean" ? action.completed : true;
          if (goal.completed !== nextDone) {
            store.toggleGoal(goal.id);
          }
          results.push({
            kind: "complete_goal",
            label: nextDone ? `Marked done: ${goal.title}` : `Reopened: ${goal.title}`,
            ok: true,
          });
          break;
        }

        case "delete_goal": {
          const goal = findGoal(snapshot.goals, action.goalId, action.matchTitle, todayStr);
          if (!goal) {
            results.push({
              kind: "delete_goal",
              label: `Goal not found: ${action.matchTitle || action.goalId || "unknown"}`,
              ok: false,
            });
            break;
          }
          store.deleteGoal(goal.id);
          results.push({ kind: "delete_goal", label: `Deleted goal: ${goal.title}`, ok: true });
          break;
        }

        case "add_habit": {
          const title = (action.title || "").trim();
          if (!title) {
            results.push({ kind: "add_habit", label: "Skipped empty habit", ok: false });
            break;
          }
          const startDate = isValidDateStr(action.startDate) ? action.startDate.trim() : todayStr;
          const durationDays =
            typeof action.durationDays === "number" && action.durationDays > 0
              ? Math.min(365, Math.round(action.durationDays))
              : 30;
          const endDate = isValidDateStr(action.endDate)
            ? action.endDate.trim()
            : format(addDays(new Date(`${startDate}T00:00:00`), durationDays - 1), "yyyy-MM-dd");
          const frequency =
            action.frequency === "weekdays" ||
            action.frequency === "weekends" ||
            action.frequency === "custom"
              ? action.frequency
              : "daily";

          store.addStreakGoal({
            title,
            category: matchCategoryId(action.category, snapshot.customConfig),
            priority: matchPriorityId(action.priority, snapshot.customConfig),
            notes: (action.notes || "").trim(),
            startDate,
            endDate,
            frequency,
            ...(frequency === "custom" && Array.isArray(action.customDays)
              ? { customDays: action.customDays.filter((d) => d >= 0 && d <= 6) }
              : {}),
            active: true,
          });
          results.push({ kind: "add_habit", label: `Added habit: ${title} (${frequency})`, ok: true });
          break;
        }

        case "toggle_habit": {
          const habit = findHabit(snapshot.streakGoals, action.habitId, action.matchTitle);
          if (!habit) {
            results.push({
              kind: "toggle_habit",
              label: `Habit not found: ${action.matchTitle || action.habitId || "unknown"}`,
              ok: false,
            });
            break;
          }
          store.updateStreakGoal(habit.id, { active: Boolean(action.active) });
          results.push({
            kind: "toggle_habit",
            label: `${action.active ? "Resumed" : "Paused"} habit: ${habit.title}`,
            ok: true,
          });
          break;
        }

        case "add_checklist": {
          const title = (action.title || "").trim();
          const rawItems = Array.isArray(action.items)
            ? action.items.map((x) => String(x || "").trim()).filter(Boolean)
            : [];
          if (!title) {
            results.push({ kind: "add_checklist", label: "Skipped empty checklist", ok: false });
            break;
          }
          const dueDate = isValidDateStr(action.dueDate) ? action.dueDate.trim() : todayStr;
          const items = rawItems.map((text, idx) => ({
            id: `ci_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            text,
            done: false,
          }));
          store.addChecklist({
            title,
            dueDate,
            assignee: "",
            items,
          });
          results.push({
            kind: "add_checklist",
            label: `Created checklist: ${title} (${items.length} item${items.length === 1 ? "" : "s"})`,
            ok: true,
          });
          break;
        }

        case "add_checklist_items": {
          const checklist = findChecklist(
            snapshot.checklists,
            action.checklistId,
            action.checklistTitle
          );
          if (!checklist) {
            results.push({
              kind: "add_checklist_items",
              label: `Checklist not found: ${action.checklistTitle || action.checklistId || "unknown"}`,
              ok: false,
            });
            break;
          }
          const rawItems = Array.isArray(action.items)
            ? action.items.map((x) => String(x || "").trim()).filter(Boolean)
            : [];
          if (rawItems.length === 0) break;
          const appended = rawItems.map((text, idx) => ({
            id: `ci_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            text,
            done: false,
          }));
          store.updateChecklist(checklist.id, {
            items: [...(checklist.items || []), ...appended],
          });
          results.push({
            kind: "add_checklist_items",
            label: `Added ${appended.length} item(s) to ${checklist.title}`,
            ok: true,
          });
          break;
        }

        case "toggle_checklist_item": {
          const checklist = findChecklist(
            snapshot.checklists,
            action.checklistId,
            action.checklistTitle
          );
          if (!checklist) {
            results.push({
              kind: "toggle_checklist_item",
              label: `Checklist not found: ${action.checklistTitle || "unknown"}`,
              ok: false,
            });
            break;
          }
          const q = normalize(action.itemText);
          let matched = false;
          const nextDone = typeof action.done === "boolean" ? action.done : true;
          const updatedItems = (checklist.items || []).map((item) => {
            if (!matched && (normalize(item.text) === q || normalize(item.text).includes(q))) {
              matched = true;
              return { ...item, done: nextDone };
            }
            return item;
          });
          if (!matched) {
            results.push({
              kind: "toggle_checklist_item",
              label: `Item not found: ${action.itemText}`,
              ok: false,
            });
            break;
          }
          store.updateChecklist(checklist.id, { items: updatedItems });
          results.push({
            kind: "toggle_checklist_item",
            label: `${nextDone ? "Checked" : "Unchecked"} "${action.itemText}" in ${checklist.title}`,
            ok: true,
          });
          break;
        }

        case "create_board_task": {
          const title = (action.title || "").trim();
          if (!title) {
            results.push({ kind: "create_board_task", label: "Skipped empty task", ok: false });
            break;
          }
          const bq = normalize(action.boardName);
          const board =
            (action.boardId && snapshot.boards.find((b) => b.id === action.boardId)) ||
            (bq &&
              snapshot.boards.find(
                (b) => normalize(b.name) === bq || normalize(b.name).includes(bq)
              )) ||
            snapshot.boards[0];

          if (!board) {
            results.push({
              kind: "create_board_task",
              label: "No board found — create a board first",
              ok: false,
            });
            break;
          }
          const boardCols = snapshot.columns.filter((c) => c.boardId === board.id);
          const cq = normalize(action.columnTitle);
          const col =
            (cq &&
              boardCols.find(
                (c) => normalize(c.title) === cq || normalize(c.title).includes(cq)
              )) ||
            boardCols.find((c) => normalize(c.title).includes("to do")) ||
            boardCols[0];

          if (!col) {
            results.push({
              kind: "create_board_task",
              label: `Board "${board.name}" has no columns`,
              ok: false,
            });
            break;
          }

          const created = store.createTask(board.id, col.id, title);
          if (created?.id && (action.description || action.priority || isValidDateStr(action.dueDate))) {
            store.updateTask(created.id, {
              ...(action.description ? { description: action.description } : {}),
              ...(action.priority ? { priority: matchPriorityId(action.priority, snapshot.customConfig) } : {}),
              ...(isValidDateStr(action.dueDate) ? { dueDate: action.dueDate.trim() } : {}),
            });
          }
          results.push({
            kind: "create_board_task",
            label: `Added board task: ${title} → ${board.name}`,
            ok: true,
          });
          break;
        }

        case "create_goal_plan": {
          const name = (action.name || "").trim();
          const items = Array.isArray(action.items)
            ? action.items
                .filter((it) => it && typeof it.title === "string" && it.title.trim())
                .map((it) => ({
                  title: it.title.trim(),
                  category: matchCategoryId(it.category, snapshot.customConfig),
                  priority: matchPriorityId(it.priority, snapshot.customConfig),
                  notes: (it.notes || "").trim(),
                  ...(typeof it.targetValue === "number" && it.targetValue > (it.startValue ?? 0)
                    ? {
                        startValue: it.startValue ?? 0,
                        targetValue: it.targetValue,
                        currentValue: it.startValue ?? 0,
                        unit: it.unit || "",
                        precision: 1,
                      }
                    : {}),
                }))
            : [];
          if (!name || items.length === 0) {
            results.push({
              kind: "create_goal_plan",
              label: "Skipped empty goal plan",
              ok: false,
            });
            break;
          }
          store.addTemplate(
            name,
            (action.description || "").trim(),
            items,
            isValidDateStr(action.dueDate) ? action.dueDate.trim() : undefined
          );
          results.push({
            kind: "create_goal_plan",
            label: `Created plan: ${name} (${items.length} goal${items.length === 1 ? "" : "s"})`,
            ok: true,
          });
          break;
        }

        default:
          break;
      }
    } catch (err: any) {
      results.push({
        kind: (action as any).type || "error",
        label: err?.message || "Action failed",
        ok: false,
      });
    }
  }

  return results;
}
