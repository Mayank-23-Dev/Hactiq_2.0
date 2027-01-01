// mcp-server/index.mjs
// Standalone stdio MCP server for Hactiq (backed directly by Supabase + Realtime).
// Changes made via MCP appear live inside the Hactiq desktop app automatically.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const USER_ID = process.env.HACTIQ_USER_ID;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !USER_ID) {
  console.error(
    "Missing required environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, HACTIQ_USER_ID"
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const todayStr = () => new Date().toISOString().slice(0, 10);

const textResult = (obj) => ({
  content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }],
});

const errResult = (msg) => ({
  isError: true,
  content: [{ type: "text", text: String(msg) }],
});

const server = new McpServer({
  name: "hactiq",
  version: "1.0.0",
});

// ---------------------------------------------------------------------------
// Goals & Today
// ---------------------------------------------------------------------------
server.tool(
  "list_goals",
  "List the user's Hactiq daily goals. Filter optionally by date (YYYY-MM-DD) or completion status.",
  {
    date: z.string().optional().describe("YYYY-MM-DD date filter (defaults to all recent goals)"),
    include_completed: z.boolean().optional().default(true),
  },
  async ({ date, include_completed }) => {
    let query = supabase
      .from("goals")
      .select("id, title, category, priority, completed, date, notes, status, start_value, target_value, current_value, unit")
      .eq("user_id", USER_ID)
      .order("date", { ascending: false })
      .limit(100);
    if (date) query = query.eq("date", date);
    if (include_completed === false) query = query.eq("completed", false);
    const { data, error } = await query;
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

server.tool(
  "add_goal",
  "Create a new daily goal in Hactiq (syncs live to Today & Goal Board).",
  {
    title: z.string().min(1),
    category: z.string().optional().default("Personal"),
    priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
    date: z.string().optional().describe("YYYY-MM-DD (defaults to today)"),
    notes: z.string().optional().default(""),
  },
  async ({ title, category, priority, date, notes }) => {
    const id = `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const row = {
      id,
      user_id: USER_ID,
      title,
      category,
      priority,
      completed: false,
      date: date || todayStr(),
      notes,
      status: "todo",
    };
    const { data, error } = await supabase.from("goals").insert(row).select().single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

server.tool(
  "toggle_goal",
  "Mark a Hactiq goal as completed or incomplete.",
  {
    id: z.string().min(1),
    completed: z.boolean(),
  },
  async ({ id, completed }) => {
    const { data, error } = await supabase
      .from("goals")
      .update({ completed, status: completed ? "done" : "todo" })
      .eq("id", id)
      .eq("user_id", USER_ID)
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

server.tool(
  "update_goal",
  "Update title, category, priority, notes, or board stage of a Hactiq goal.",
  {
    id: z.string().min(1),
    title: z.string().optional(),
    category: z.string().optional(),
    priority: z.enum(["low", "medium", "high"]).optional(),
    notes: z.string().optional(),
    status: z.string().optional(),
  },
  async ({ id, ...updates }) => {
    const clean = Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined));
    const { data, error } = await supabase
      .from("goals")
      .update(clean)
      .eq("id", id)
      .eq("user_id", USER_ID)
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

server.tool(
  "delete_goal",
  "Delete a Hactiq goal permanently by ID.",
  { id: z.string().min(1) },
  async ({ id }) => {
    const { error } = await supabase
      .from("goals")
      .delete()
      .eq("id", id)
      .eq("user_id", USER_ID);
    if (error) return errResult(error.message);
    return textResult({ deleted: true, id });
  }
);

// ---------------------------------------------------------------------------
// Habits & Monthly Goal Plans
// ---------------------------------------------------------------------------
server.tool(
  "list_habits",
  "List recurring habits (streak goals) in Hactiq.",
  {},
  async () => {
    const { data, error } = await supabase
      .from("streak_goals")
      .select("id, title, category, priority, frequency, start_date, end_date, active")
      .eq("user_id", USER_ID);
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

server.tool(
  "create_habit",
  "Create a new recurring habit in Hactiq.",
  {
    title: z.string().min(1),
    category: z.string().optional().default("Personal"),
    priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
    frequency: z.enum(["daily", "weekdays", "weekends"]).optional().default("daily"),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
  },
  async ({ title, category, priority, frequency, start_date, end_date }) => {
    const start = start_date || todayStr();
    const endDateObj = new Date();
    endDateObj.setDate(endDateObj.getDate() + 30);
    const end = end_date || endDateObj.toISOString().slice(0, 10);
    const id = `sg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase
      .from("streak_goals")
      .insert({
        id,
        user_id: USER_ID,
        title,
        category,
        priority,
        frequency,
        start_date: start,
        end_date: end,
        active: true,
      })
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

server.tool(
  "list_goal_plans",
  "List long-term / monthly goal plans (with slider targets) in Hactiq.",
  {},
  async () => {
    const { data, error } = await supabase
      .from("goal_templates")
      .select("id, name, description, due_date, items")
      .eq("user_id", USER_ID);
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

// ---------------------------------------------------------------------------
// Boards & Tasks
// ---------------------------------------------------------------------------
server.tool(
  "list_boards",
  "List all Kanban boards owned by the user in Hactiq.",
  {},
  async () => {
    const { data, error } = await supabase
      .from("boards")
      .select("id, name, description, color, last_modified")
      .eq("user_id", USER_ID);
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

server.tool(
  "create_board",
  "Create a new Kanban board with default To Do, In Progress, and Done columns.",
  {
    name: z.string().min(1),
    description: z.string().optional().default(""),
    color: z.string().optional().default("#2563eb"),
  },
  async ({ name, description, color }) => {
    const boardId = `b${Date.now()}`;
    const { data: board, error } = await supabase
      .from("boards")
      .insert({
        id: boardId,
        user_id: USER_ID,
        name,
        description,
        color,
        last_modified: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      })
      .select()
      .single();
    if (error) return errResult(error.message);

    const cols = [
      { id: `${boardId}_todo`, board_id: boardId, title: "To Do", order: 0 },
      { id: `${boardId}_doing`, board_id: boardId, title: "In Progress", order: 1 },
      { id: `${boardId}_done`, board_id: boardId, title: "Done", order: 2 },
    ];
    await supabase.from("columns").insert(cols);
    return textResult({ board, columns: cols });
  }
);

server.tool(
  "list_tasks",
  "List Kanban tasks across the user's boards (optionally filtered by board_id).",
  { board_id: z.string().optional() },
  async ({ board_id }) => {
    const { data: boards } = await supabase.from("boards").select("id").eq("user_id", USER_ID);
    const allowedIds = (boards || []).map((b) => b.id);
    if (allowedIds.length === 0) return textResult([]);
    let query = supabase
      .from("tasks")
      .select("id, board_id, column_id, title, description, priority, due_date, labels, subtasks")
      .in("board_id", allowedIds);
    if (board_id) query = query.eq("board_id", board_id);
    const { data, error } = await query;
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

server.tool(
  "create_task",
  "Create a new task inside a Hactiq Kanban board.",
  {
    board_id: z.string().min(1),
    title: z.string().min(1),
    description: z.string().optional().default(""),
    priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
    column_title: z.string().optional().default("To Do"),
  },
  async ({ board_id, title, description, priority, column_title }) => {
    const { data: cols, error: colErr } = await supabase
      .from("columns")
      .select("id, title")
      .eq("board_id", board_id)
      .order("order", { ascending: true });
    if (colErr || !cols?.length) return errResult("Board columns not found.");
    const target =
      cols.find((c) => c.title.toLowerCase() === column_title.toLowerCase()) || cols[0];

    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        id,
        board_id,
        column_id: target.id,
        title,
        description,
        priority,
        labels: [],
        subtasks: [],
      })
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

server.tool(
  "move_task",
  "Move a Kanban task to another column by column title (e.g. 'In Progress', 'Done').",
  {
    task_id: z.string().min(1),
    target_column_title: z.string().min(1),
  },
  async ({ task_id, target_column_title }) => {
    const { data: task, error: tErr } = await supabase
      .from("tasks")
      .select("id, board_id")
      .eq("id", task_id)
      .single();
    if (tErr || !task) return errResult("Task not found.");
    const { data: cols } = await supabase
      .from("columns")
      .select("id, title")
      .eq("board_id", task.board_id);
    const dest = (cols || []).find(
      (c) => c.title.toLowerCase() === target_column_title.toLowerCase()
    );
    if (!dest) return errResult(`Column "${target_column_title}" not found.`);
    const { data, error } = await supabase
      .from("tasks")
      .update({ column_id: dest.id })
      .eq("id", task_id)
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

// ---------------------------------------------------------------------------
// Checklists
// ---------------------------------------------------------------------------
server.tool(
  "list_checklists",
  "List reusable checklists in Hactiq.",
  {},
  async () => {
    const { data, error } = await supabase
      .from("checklists")
      .select("id, title, due_date, items")
      .eq("user_id", USER_ID);
    if (error) return errResult(error.message);
    return textResult(data || []);
  }
);

server.tool(
  "create_checklist",
  "Create a new reusable checklist in Hactiq.",
  {
    title: z.string().min(1),
    items: z.array(z.string()).optional().default([]),
  },
  async ({ title, items }) => {
    const id = `cl_${Date.now()}`;
    const formatted = items.map((text, idx) => ({
      id: `item_${Date.now()}_${idx}`,
      text,
      done: false,
    }));
    const { data, error } = await supabase
      .from("checklists")
      .insert({
        id,
        user_id: USER_ID,
        title,
        due_date: todayStr(),
        items: formatted,
      })
      .select()
      .single();
    if (error) return errResult(error.message);
    return textResult(data);
  }
);

// ---------------------------------------------------------------------------
// Insights
// ---------------------------------------------------------------------------
server.tool(
  "get_insights_summary",
  "Summarize the user's Hactiq productivity metrics (completion rate, goals, habits, boards).",
  {},
  async () => {
    const [goalsRes, habitsRes, boardsRes] = await Promise.all([
      supabase.from("goals").select("completed, date, category").eq("user_id", USER_ID),
      supabase.from("streak_goals").select("active").eq("user_id", USER_ID),
      supabase.from("boards").select("id").eq("user_id", USER_ID),
    ]);
    const goals = goalsRes.data || [];
    const total = goals.length;
    const completed = goals.filter((g) => g.completed).length;
    const today = todayStr();
    const todayGoals = goals.filter((g) => g.date === today);
    return textResult({
      total_goals: total,
      completed_goals: completed,
      completion_rate_pct: total > 0 ? Math.round((completed / total) * 100) : 0,
      today_total: todayGoals.length,
      today_completed: todayGoals.filter((g) => g.completed).length,
      active_habits: (habitsRes.data || []).filter((h) => h.active).length,
      boards_count: (boardsRes.data || []).length,
    });
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
