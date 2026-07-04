// src/app/store.tsx
import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { useTheme } from "next-themes";
import { useAuth } from "../contexts/AuthContext";
import { format, subDays, eachDayOfInterval } from "date-fns";
import { supabase } from "../lib/supabase";
import { auth } from "../lib/firebase";
import { useRealtimeTable } from "../hooks/useRealtimeTable";

export const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export type Priority = string;

export interface Goal {
  id: string;
  title: string;
  category: string;
  priority: string;
  completed: boolean;
  date: string; // YYYY-MM-DD
  notes: string;
  streakId?: string;
  status: string;
}

export interface StreakGoal {
  id: string;
  title: string;
  category: string;
  priority: string;
  notes: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  frequency: 'daily' | 'weekdays' | 'weekends' | 'custom';
  customDays?: number[]; // 0=Sun..6=Sat
  active: boolean;
  createdAt: string;
}

export interface GoalTemplateItem {
  id: string;
  template_id: string;
  title: string;
  category: string;
  priority: string;
  notes: string;
}

export interface GoalTemplate {
  id: string;
  user_id?: string;
  name: string;
  description?: string;
  items?: GoalTemplateItem[];
}

export interface DayMetadata {
  mood?: string;
  energy?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Checklist {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  assignee: string;
  items: ChecklistItem[];
  createdAt: string;
}

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  bio?: string;
  avatarUrl?: string;
}

export interface CustomConfig {
  categories: { id: string; name: string; order: number }[];
  priorities: { id: string; name: string; color: string; order: number }[];
  moods: { id: string; name: string; order: number }[];
  energies: { id: string; name: string; order: number }[];
  boardStages: { id: string; name: string; order: number }[];
  personaTemplates: {
    id: string;
    name: string;
    description?: string;
    defaultCategoryId?: string;
    defaultPriorityId?: string;
    sampleGoalTitle?: string;
  }[];
  assignees?: { id: string; name: string; role: string }[];
  labels?: { id: string; name: string; color: string }[];
  boardLabels?: Record<string, { id: string; name: string; color: string }[]>;
}

export type ActivityType =
  | 'goal_created'
  | 'goal_completed'
  | 'goal_deleted'
  | 'goal_moved'
  | 'board_created'
  | 'goal_edited'
  | 'carried_forward'
  | 'goal_archived'
  | 'checklist_created'
  | 'checklist_updated'
  | 'checklist_deleted';

export interface Activity {
  id: string;
  userId: string;
  type: ActivityType;
  message: string;
  boardName?: string;
  goalTitle?: string;
  timestamp: string; // ISO String to persist
  read: boolean;
}

const initialCustomConfig: CustomConfig = {
  categories: [
    { id: "health", name: "Health", order: 1 },
    { id: "work", name: "Work", order: 2 },
    { id: "personal", name: "Personal", order: 3 },
    { id: "learning", name: "Learning", order: 4 },
    { id: "other", name: "Other", order: 5 }
  ],
  priorities: [
    { id: "high", name: "High", color: "red", order: 1 },
    { id: "medium", name: "Medium", color: "orange", order: 2 },
    { id: "low", name: "Low", color: "green", order: 3 }
  ],
  moods: [
    { id: "Good", name: "Good", order: 1 },
    { id: "Okay", name: "Okay", order: 2 },
    { id: "Bad", name: "Bad", order: 3 }
  ],
  energies: [
    { id: "High", name: "High", order: 1 },
    { id: "Medium", name: "Medium", order: 2 },
    { id: "Low", name: "Low", order: 3 }
  ],
  boardStages: [
    { id: "todo", name: "todo", order: 1 },
    { id: "in-progress", name: "Inprogress", order: 2 },
    { id: "done", name: "Done", order: 3 }
  ],
  personaTemplates: [
    { id: "pt1", name: "Student", description: "Focus on studies", defaultCategoryId: "learning", defaultPriorityId: "high", sampleGoalTitle: "Study for 2 hours" },
    { id: "pt2", name: "Freelancer", description: "Client work", defaultCategoryId: "work", defaultPriorityId: "high", sampleGoalTitle: "Complete client deliverable" },
    { id: "pt3", name: "Manager", description: "Team leadership", defaultCategoryId: "work", defaultPriorityId: "medium", sampleGoalTitle: "1-on-1 team sync" },
    { id: "pt4", name: "Fitness Enthusiast", description: "Workout and diet", defaultCategoryId: "health", defaultPriorityId: "high", sampleGoalTitle: "Go to the gym" },
    { id: "pt5", name: "Developer", description: "Coding and projects", defaultCategoryId: "work", defaultPriorityId: "medium", sampleGoalTitle: "Write unit tests" },
    { id: "pt6", name: "Writer", description: "Writing goals", defaultCategoryId: "personal", defaultPriorityId: "medium", sampleGoalTitle: "Write 500 words" },
    { id: "pt7", name: "Entrepreneur", description: "Business growth", defaultCategoryId: "work", defaultPriorityId: "high", sampleGoalTitle: "Review business metrics" },
    { id: "pt8", name: "Parent", description: "Family time", defaultCategoryId: "personal", defaultPriorityId: "high", sampleGoalTitle: "Quality time with kids" },
    { id: "pt9", name: "Teacher", description: "Class prep", defaultCategoryId: "work", defaultPriorityId: "medium", sampleGoalTitle: "Prepare lesson plan" },
    { id: "pt10", name: "Artist", description: "Creative work", defaultCategoryId: "personal", defaultPriorityId: "medium", sampleGoalTitle: "Spend 1 hour drawing" },
  ],
  assignees: [
    { id: "AC", name: "Alex Carter", role: "UX Designer" },
    { id: "BK", name: "Billie King", role: "Frontend Dev" },
    { id: "CL", name: "Chris Lee", role: "Backend Dev" },
    { id: "DM", name: "Dani Miller", role: "Product Manager" },
    { id: "EW", name: "Eli Wong", role: "DevOps Eng" },
  ],
  labels: [],
  boardLabels: {}
};

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string;
  assignees: string[];
  labels: string[];
  subtasks: Subtask[];
  comments: number;
  attachments: number;
  columnId: string;
  boardId: string;
}

export interface Column {
  id: string;
  title: string;
  boardId: string;
}

export interface Board {
  id: string;
  name: string;
  description: string;
  color: string;
  lastModified: string;
}

export interface ActivityItem {
  id: string;
  text: string;
  time: string;
  boardName: string;
}

const AVATARS = ["AC", "BK", "CL", "DM", "EW"];
const AVATAR_COLORS = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#3b82f6"];

const initialBoards: Board[] = [
  { id: "b1", name: "Product Roadmap", description: "Q3 feature planning and delivery", color: "#6366f1", lastModified: "2026-06-12" },
  { id: "b2", name: "Marketing Campaign", description: "Summer launch campaign tasks", color: "#ec4899", lastModified: "2026-06-11" },
  { id: "b3", name: "Bug Tracker", description: "Known issues and fixes", color: "#f59e0b", lastModified: "2026-06-10" },
  { id: "b4", name: "Design System", description: "Component library updates", color: "#10b981", lastModified: "2026-06-09" },
];

const initialColumns: Column[] = [
  { id: "c1", title: "To Do", boardId: "b1" },
  { id: "c2", title: "In Progress", boardId: "b1" },
  { id: "c3", title: "Done", boardId: "b1" },
  { id: "c4", title: "To Do", boardId: "b2" },
  { id: "c5", title: "In Progress", boardId: "b2" },
  { id: "c6", title: "Done", boardId: "b2" },
  { id: "c7", title: "To Do", boardId: "b3" },
  { id: "c8", title: "In Progress", boardId: "b3" },
  { id: "c9", title: "Done", boardId: "b3" },
  { id: "c10", title: "To Do", boardId: "b4" },
  { id: "c11", title: "In Progress", boardId: "b4" },
  { id: "c12", title: "Done", boardId: "b4" },
];

const initialTasks: Task[] = [
  {
    id: "t1", title: "Design new onboarding flow", description: "Create wireframes and high-fidelity mockups for the new user onboarding experience.",
    priority: "high", dueDate: "2026-06-20", assignees: ["AC", "BK"], labels: ["Design", "UX"],
    subtasks: [{ id: "s1", title: "Wireframes", done: true }, { id: "s2", title: "Mockups", done: false }, { id: "s3", title: "Prototype", done: false }],
    comments: 4, attachments: 2, columnId: "c1", boardId: "b1",
  },
  {
    id: "t2", title: "Implement authentication", description: "Add OAuth2 login with Google and GitHub providers.",
    priority: "high", dueDate: "2026-06-18", assignees: ["CL"], labels: ["Backend", "Security"],
    subtasks: [{ id: "s4", title: "Google OAuth", done: true }, { id: "s5", title: "GitHub OAuth", done: true }],
    comments: 2, attachments: 0, columnId: "c2", boardId: "b1",
  },
  {
    id: "t3", title: "Write API documentation", description: "Document all REST endpoints with examples and response schemas.",
    priority: "medium", dueDate: "2026-06-25", assignees: ["DM", "EW"], labels: ["Docs"],
    subtasks: [{ id: "s6", title: "Auth endpoints", done: false }, { id: "s7", title: "User endpoints", done: false }],
    comments: 1, attachments: 1, columnId: "c1", boardId: "b1",
  },
  {
    id: "t4", title: "Set up CI/CD pipeline", description: "Configure GitHub Actions for automated testing and deployment.",
    priority: "medium", dueDate: "2026-06-15", assignees: ["AC"], labels: ["DevOps"],
    subtasks: [{ id: "s8", title: "Test runner", done: true }, { id: "s9", title: "Deploy job", done: true }],
    comments: 0, attachments: 0, columnId: "c3", boardId: "b1",
  },
  {
    id: "t5", title: "Homepage redesign", description: "Revamp the marketing homepage for summer campaign.",
    priority: "high", dueDate: "2026-06-22", assignees: ["BK", "CL"], labels: ["Marketing", "Design"],
    subtasks: [{ id: "s10", title: "Hero section", done: true }, { id: "s11", title: "Features grid", done: false }],
    comments: 6, attachments: 3, columnId: "c4", boardId: "b2",
  },
  {
    id: "t6", title: "Social media assets", description: "Create banners and posts for Instagram, Twitter, LinkedIn.",
    priority: "low", dueDate: "2026-06-17", assignees: ["DM"], labels: ["Design"],
    subtasks: [], comments: 2, attachments: 5, columnId: "c5", boardId: "b2",
  },
  {
    id: "t7", title: "Fix login redirect bug", description: "Users are redirected to 404 after password reset on mobile.",
    priority: "high", dueDate: "2026-06-14", assignees: ["EW"], labels: ["Bug", "Mobile"],
    subtasks: [{ id: "s12", title: "Reproduce", done: true }, { id: "s13", title: "Fix", done: false }],
    comments: 3, attachments: 0, columnId: "c7", boardId: "b3",
  },
  {
    id: "t8", title: "Memory leak in dashboard", description: "Component unmount not cleaning up event listeners.",
    priority: "medium", dueDate: "2026-06-16", assignees: ["AC", "CL"], labels: ["Bug", "Frontend"],
    subtasks: [{ id: "s14", title: "Profile memory", done: true }],
    comments: 1, attachments: 0, columnId: "c8", boardId: "b3",
  },
];

const initialActivity: ActivityItem[] = [
  { id: "a1", text: 'Moved "Design new onboarding flow" to In Progress', time: "2 min ago", boardName: "Product Roadmap" },
  { id: "a2", text: 'Created task "Fix login redirect bug"', time: "1 hr ago", boardName: "Bug Tracker" },
  { id: "a3", text: 'Completed "Set up CI/CD pipeline"', time: "3 hrs ago", boardName: "Product Roadmap" },
  { id: "a4", text: 'Added comment on "Homepage redesign"', time: "5 hrs ago", boardName: "Marketing Campaign" },
  { id: "a5", text: 'Assigned "Memory leak in dashboard" to AC', time: "Yesterday", boardName: "Bug Tracker" },
];

const todayStr = getLocalDateString();
const yesterdayStr = getLocalDateString(subDays(new Date(), 1));

const initialGoals: Goal[] = [
  { id: "g1", title: "Morning Exercise", category: "Health", priority: "high", completed: true, date: todayStr, notes: "Felt great!", status: "done" },
  { id: "g2", title: "Learn 5 new JS patterns", category: "Learning", priority: "medium", completed: false, date: todayStr, notes: "", status: "todo" },
  { id: "g3", title: "Complete Project Report", category: "Work", priority: "high", completed: true, date: yesterdayStr, notes: "Sent to boss.", status: "done" },
  { id: "g4", title: "Read 20 pages", category: "Personal", priority: "low", completed: false, date: yesterdayStr, notes: "", status: "todo" }
];

const initialTemplates: GoalTemplate[] = [
  {
    id: "gt1",
    name: "Meditation & Mind",
    description: "Daily mindfulness routines",
    items: [
      { id: "gti1", template_id: "gt1", title: "Meditation", category: "Health", priority: "medium", notes: "15 minutes mindfulness" }
    ]
  },
  {
    id: "gt2",
    name: "Inbox Zero",
    description: "Clear work communications",
    items: [
      { id: "gti2", template_id: "gt2", title: "Inbox Zero", category: "Work", priority: "high", notes: "Clear all emails" }
    ]
  }
];

const initialMetadata: Record<string, DayMetadata> = {
  [todayStr]: { mood: "Good", energy: "High" }
};

export interface AppState {
  boards: Board[];
  columns: Column[];
  tasks: Task[];
  activity: ActivityItem[];
  theme: "light" | "dark" | "system";
  avatarColors: Record<string, string>;
  goals: Goal[];
  streakGoals: StreakGoal[];
  templates: GoalTemplate[];
  dailyMetadata: Record<string, DayMetadata>;
  groqApiKey: string;
  aiFeaturesConfig: Record<string, boolean>;
  customConfig: CustomConfig;
  userProfile: UserProfile;
  activities: Activity[];
  checklists: Checklist[];
}

export interface AppContextValue extends AppState {
  createBoard: (name: string, description: string, color: string) => void;
  updateBoard: (id: string, updates: Partial<Board>) => void;
  deleteBoard: (id: string) => void;
  createTask: (boardId: string, columnId: string, title: string) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  moveTask: (taskId: string, toColumnId: string) => void;
  addColumn: (boardId: string, title: string) => void;
  updateColumn: (id: string, title: string) => void;
  deleteColumn: (id: string) => void;
  setTheme: (theme: "light" | "dark" | "system") => void;
  getAvatarColor: (initials: string) => string;
  // Goal Tracker Methods
  addGoal: (goal: Omit<Goal, "id">) => void;
  updateGoal: (id: string, updates: Partial<Goal>) => void;
  deleteGoal: (id: string) => void;
  toggleGoal: (id: string) => void;
  carryForwardGoal: (id: string) => void;
  // Streak Goals
  addStreakGoal: (streakGoal: Omit<StreakGoal, "id" | "createdAt">) => void;
  updateStreakGoal: (id: string, updates: Partial<StreakGoal>) => void;
  deleteStreakGoal: (id: string) => void;
  regenerateAllStreakGoals: () => void;
  generateMissingStreakInstances: (streak: StreakGoal, currentGoals: Goal[]) => Goal[];
  // Templates & Metadata
  addTemplate: (name: string, description: string, items: { title: string; category: string; priority: string; notes: string }[]) => void;
  updateTemplate: (id: string, name: string, description: string, items: { title: string; category: string; priority: string; notes: string }[]) => void;
  deleteTemplate: (id: string) => void;
  setDayMetadata: (date: string, metadata: Partial<DayMetadata>) => void;
  // Checklists
  addChecklist: (checklist: Omit<Checklist, "id" | "createdAt">) => void;
  updateChecklist: (id: string, updates: Partial<Checklist>) => void;
  deleteChecklist: (id: string) => void;
  // AI Config
  setGroqApiKey: (key: string) => void;
  toggleAiFeature: (featureKey: string, enabled: boolean) => void;
  updateCustomConfig: (updates: Partial<CustomConfig>) => void;
  // User Profile
  updateUserProfile: (profile: Partial<UserProfile>) => void;
  // Activity Logging System Actions
  addActivity: (activity: Omit<Activity, 'id' | 'timestamp' | 'userId' | 'read'>) => void;
  markAllActivitiesAsRead: () => void;
  markActivityRead: (id: string) => void;
  deleteActivity: (id: string) => void;
  isLoadingData: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const safeParse = <T,>(key: string, fallback: T): T => {
    try {
      const item = localStorage.getItem(key);
      if (!item || item === "null" || item === "undefined") return fallback;
      const parsed = JSON.parse(item);
      if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
      if (
        fallback && typeof fallback === "object" && !Array.isArray(fallback) &&
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ) {
        return { ...fallback, ...parsed };
      }
      return parsed;
    } catch (e) {
      return fallback;
    }
  };

  const { user, isAuthenticated, userProfile, updateUserProfile, uid } = useAuth();

  const { data: boards, setData: setBoards, isLoading: isLoadingBoards } = useRealtimeTable<Board>(
    "boards",
    uid,
    {
      guestData: safeParse("gt_boards", initialBoards),
      mapRow: (b: any) => ({
        id: b.id,
        name: b.name,
        description: b.description || "",
        color: b.color || "#6366f1",
        lastModified: b.last_modified
      })
    }
  );

  const { data: columns, setData: setColumns, isLoading: isLoadingColumns } = useRealtimeTable<Column>(
    "columns",
    uid,
    {
      filterField: null, // Subscribe to columns without client-side filter (secured via database RLS)
      guestData: safeParse("gt_columns", initialColumns),
      mapRow: (c: any) => ({
        id: c.id,
        title: c.title,
        boardId: c.board_id
      })
    }
  );

  const { data: tasks, setData: setTasks, isLoading: isLoadingTasks } = useRealtimeTable<Task>(
    "tasks",
    uid,
    {
      filterField: null, // Subscribe to tasks without client-side filter (secured via database RLS)
      guestData: safeParse("gt_tasks", initialTasks),
      mapRow: (t: any) => ({
        id: t.id,
        title: t.title,
        description: t.description || "",
        priority: t.priority || "medium",
        dueDate: t.due_date || "",
        assignees: t.assignees || [],
        labels: t.labels || [],
        subtasks: t.subtasks || [],
        comments: t.comments || 0,
        attachments: t.attachments || 0,
        columnId: t.column_id,
        boardId: t.board_id
      })
    }
  );

  const { data: goals, setData: setGoals, isLoading: isLoadingGoals } = useRealtimeTable<Goal>(
    "goals",
    uid,
    {
      orderByField: "created_at",
      orderDescending: true,
      guestData: safeParse("gt_goals", initialGoals),
      mapRow: (g: any) => ({
        id: g.id,
        title: g.title,
        category: g.category || "Other",
        priority: g.priority || "medium",
        completed: g.completed,
        date: g.date,
        notes: g.notes || "",
        streakId: g.streak_id || undefined,
        status: g.status || "todo"
      })
    }
  );

  const { data: streakGoals, setData: setStreakGoals, isLoading: isLoadingStreakGoals } = useRealtimeTable<StreakGoal>(
    "streak_goals",
    uid,
    {
      guestData: safeParse("gt_streak_goals", []),
      mapRow: (sg: any) => ({
        id: sg.id,
        title: sg.title,
        category: sg.category || "Other",
        priority: sg.priority || "medium",
        notes: sg.notes || "",
        startDate: sg.start_date,
        endDate: sg.end_date,
        frequency: sg.frequency as any,
        customDays: sg.custom_days || [],
        active: sg.active,
        createdAt: sg.created_at
      })
    }
  );

  const { data: checklists, setData: setChecklists, isLoading: isLoadingChecklists } = useRealtimeTable<Checklist>(
    "checklists",
    uid,
    {
      guestData: safeParse("gt_checklists", []),
      mapRow: (c: any) => ({
        id: c.id,
        title: c.title,
        dueDate: c.due_date,
        assignee: c.assignee || "",
        items: c.items || [],
        createdAt: c.created_at
      })
    }
  );

  // Goal Templates are split into templates and nested template items
  const { data: rawTemplates, isLoading: isLoadingTemplates } = useRealtimeTable<any>(
    "goal_templates",
    uid,
    {
      guestData: safeParse("gt_templates", initialTemplates),
      mapRow: (t: any) => ({
        id: t.id,
        user_id: t.user_id,
        name: t.name,
        description: t.description || ""
      })
    }
  );

  const { data: templateItems, isLoading: isLoadingTemplateItems } = useRealtimeTable<any>(
    "goal_template_items",
    uid,
    {
      filterField: null,
      guestData: [],
      mapRow: (item: any) => ({
        id: item.id,
        template_id: item.template_id,
        title: item.title,
        category: item.category || "Other",
        priority: item.priority || "medium",
        notes: item.notes || ""
      })
    }
  );

  const [templates, setTemplates] = useState<GoalTemplate[]>(() => safeParse("gt_templates", initialTemplates));

  useEffect(() => {
    if (!isAuthenticated) {
      setTemplates(safeParse("gt_templates", initialTemplates));
      return;
    }
    setTemplates(
      rawTemplates.map((t) => ({
        ...t,
        items: templateItems.filter((item) => item.template_id === t.id)
      }))
    );
  }, [rawTemplates, templateItems, isAuthenticated]);

  // Day Metadata mapping
  interface DayMetadataRow {
    id: string; // date
    mood?: string;
    energy?: string;
  }

  const { data: metadataList, isLoading: isLoadingMetadata } = useRealtimeTable<DayMetadataRow>(
    "day_metadata",
    uid,
    {
      guestData: [],
      primaryKeyField: "date",
      mapRow: (m: any) => ({
        id: m.date,
        mood: m.mood || undefined,
        energy: m.energy || undefined
      })
    }
  );

  const [dailyMetadata, setDailyMetadata] = useState<Record<string, DayMetadata>>(() => safeParse("gt_metadata", initialMetadata));

  useEffect(() => {
    if (!isAuthenticated) {
      setDailyMetadata(safeParse("gt_metadata", initialMetadata));
      return;
    }
    const metaRecord: Record<string, DayMetadata> = {};
    metadataList.forEach((m) => {
      metaRecord[m.id] = {
        mood: m.mood,
        energy: m.energy
      };
    });
    setDailyMetadata(metaRecord);
  }, [metadataList, isAuthenticated]);

  // Activities & Recent Activity log
  const { data: activities, setData: setActivities, isLoading: isLoadingActivities } = useRealtimeTable<Activity>(
    "activities",
    uid,
    {
      orderByField: "timestamp",
      orderDescending: true,
      guestData: safeParse("gt_activities", []),
      mapRow: (act: any) => ({
        id: act.id,
        userId: act.user_id,
        type: act.type as any,
        message: act.message,
        boardName: act.board_name || undefined,
        goalTitle: act.goal_title || undefined,
        timestamp: act.timestamp,
        read: act.read
      })
    }
  );

  const [activity, setActivity] = useState<ActivityItem[]>(() => safeParse("gt_activity", initialActivity));

  useEffect(() => {
    if (!isAuthenticated) {
      setActivity(safeParse("gt_activity", initialActivity));
      return;
    }
    setActivity(
      activities.slice(0, 10).map((act) => ({
        id: act.id,
        text: act.message,
        time: "Synced",
        boardName: act.board_name || ""
      }))
    );
  }, [activities, isAuthenticated]);

  // User preferences (configs, themes, Groq Key)
  const { data: userPreferencesList, isLoading: isLoadingPrefs } = useRealtimeTable<any>(
    "user_preferences",
    uid,
    {
      filterField: "id",
      guestData: []
    }
  );

  const [groqApiKey, setGroqApiKeyInternal] = useState<string>(() => {
    const fromLocal = safeParse("gt_groq_api_key", "");
    return fromLocal || import.meta.env.VITE_GROQ_API_KEY || "";
  });
  const [customConfig, setCustomConfig] = useState<CustomConfig>(() => safeParse("gt_custom_config", initialCustomConfig));

  const [aiFeaturesConfig, setAiFeaturesConfig] = useState<Record<string, boolean>>(() => safeParse("gt_ai_features", {
    naturalLanguageEntry: true,
    autoCategorization: true,
    dailyBriefing: true,
    smartRescheduling: true,
    autoReflection: true,
    aiInsights: true,
    smartTemplates: true,
    voiceEntry: true,
    goalDecomposition: true,
    predictiveAlert: true
  }));

  useEffect(() => {
    if (!isAuthenticated || userPreferencesList.length === 0) {
      if (!isAuthenticated) {
        setGroqApiKeyInternal(safeParse("gt_groq_api_key", ""));
        setCustomConfig(safeParse("gt_custom_config", initialCustomConfig));
        setAiFeaturesConfig(safeParse("gt_ai_features", {
          naturalLanguageEntry: true,
          autoCategorization: true,
          dailyBriefing: true,
          smartRescheduling: true,
          autoReflection: true,
          aiInsights: true,
          smartTemplates: true,
          voiceEntry: true,
          goalDecomposition: true,
          predictiveAlert: true
        }));
      }
      return;
    }

    const prefs = userPreferencesList[0];
    if (prefs) {
      if (prefs.groq_api_key) {
        setGroqApiKeyInternal(prefs.groq_api_key);
      }
      if (prefs.custom_config && Object.keys(prefs.custom_config).length > 0) {
        setCustomConfig({ ...initialCustomConfig, ...prefs.custom_config });
      }
      if (prefs.ai_features && Object.keys(prefs.ai_features).length > 0) {
        setAiFeaturesConfig(prev => ({ ...prev, ...prefs.ai_features }));
      }
    }
  }, [userPreferencesList, isAuthenticated]);

  // Derived overall loading state
  const isLoadingData =
    isAuthenticated && (
      isLoadingBoards ||
      isLoadingColumns ||
      isLoadingTasks ||
      isLoadingGoals ||
      isLoadingStreakGoals ||
      isLoadingTemplates ||
      isLoadingTemplateItems ||
      isLoadingMetadata ||
      isLoadingActivities ||
      isLoadingPrefs ||
      isLoadingChecklists
    );

  // Local storage synchronization for instant loading cache
  useEffect(() => {
    localStorage.setItem("gt_boards", JSON.stringify(boards));
    localStorage.setItem("gt_columns", JSON.stringify(columns));
    localStorage.setItem("gt_tasks", JSON.stringify(tasks));
    localStorage.setItem("gt_activity", JSON.stringify(activity));
    localStorage.setItem("gt_goals", JSON.stringify(goals));
    localStorage.setItem("gt_streak_goals", JSON.stringify(streakGoals));
    localStorage.setItem("gt_templates", JSON.stringify(templates));
    localStorage.setItem("gt_metadata", JSON.stringify(dailyMetadata));
    localStorage.setItem("gt_groq_api_key", JSON.stringify(groqApiKey));
    localStorage.setItem("gt_ai_features", JSON.stringify(aiFeaturesConfig));
    localStorage.setItem("gt_custom_config", JSON.stringify(customConfig));
    localStorage.setItem("gt_activities", JSON.stringify(activities));
    localStorage.setItem("gt_checklists", JSON.stringify(checklists));
  }, [boards, columns, tasks, activity, goals, streakGoals, templates, dailyMetadata, groqApiKey, aiFeaturesConfig, customConfig, activities, checklists]);
  
  const { theme: nextTheme, setTheme: setNextTheme } = useTheme();

  const theme = (nextTheme || "system") as "light" | "dark" | "system";
  const setTheme = useCallback((t: "light" | "dark" | "system") => {
    setNextTheme(t);
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("user_preferences").upsert({
        id: userId,
        theme: t
      }).then(({ error }) => {
        if (error) console.error("Error syncing theme to preferences:", error);
      });
    }
  }, [setNextTheme, isAuthenticated]);

  const toggleAiFeature = useCallback((featureKey: string, enabled: boolean) => {
    setAiFeaturesConfig(prev => {
      const updated = { ...prev, [featureKey]: enabled };
      const userId = auth.currentUser?.uid;
      if (userId && isAuthenticated) {
        supabase.from("user_preferences").upsert({
          id: userId,
          ai_features: updated
        }).then(({ error }) => {
          if (error) console.error("Error syncing AI feature config:", error);
        });
      }
      return updated;
    });
  }, [isAuthenticated]);

  const updateCustomConfig = useCallback((updates: Partial<CustomConfig>) => {
    setCustomConfig(prev => {
      const updated = { ...prev, ...updates };
      const userId = auth.currentUser?.uid;
      if (userId && isAuthenticated) {
        supabase.from("user_preferences").upsert({
          id: userId,
          custom_config: updated
        }).then(({ error }) => {
          if (error) console.error("Error syncing custom configurations:", error);
        });
      }
      return updated;
    });
  }, [isAuthenticated]);

  const avatarColorMap: Record<string, string> = {};
  AVATARS.forEach((a, i) => { avatarColorMap[a] = AVATAR_COLORS[i]; });

  const getAvatarColor = (initials: string) => avatarColorMap[initials] ?? "#6366f1";

  // Activity Logger Action
  const addActivity = useCallback((act: Omit<Activity, 'id' | 'timestamp' | 'userId' | 'read'>) => {
    const userId = auth.currentUser?.uid;
    const newActivity: Activity = {
      id: `act_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      userId: userId || "guest_user",
      timestamp: new Date().toISOString(),
      read: false,
      ...act
    };

    setActivities(prev => [newActivity, ...prev].slice(0, 100));

    // Keep the legacy simple activity list updated
    setActivity(prev => [{
      id: `a${Date.now()}`, text: act.message, time: "just now", boardName: act.boardName || ""
    }, ...prev.slice(0, 9)]);

    if (userId && isAuthenticated) {
      supabase.from("activities").insert({
        id: newActivity.id,
        user_id: userId,
        type: newActivity.type,
        message: newActivity.message,
        board_name: newActivity.boardName,
        goal_title: newActivity.goalTitle,
        timestamp: newActivity.timestamp,
        read: newActivity.read
      }).then(({ error }) => {
        if (error) console.error("Error recording activity in database:", error);
      });
    }
  }, [isAuthenticated]);

  const markAllActivitiesAsRead = useCallback(() => {
    setActivities(prev => prev.map(a => a.read ? a : { ...a, read: true }));
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("activities")
        .update({ read: true })
        .eq("user_id", userId)
        .eq("read", false)
        .then(({ error }) => {
          if (error) console.error("Error marking database activities as read:", error);
        });
    }
  }, [isAuthenticated]);

  const markActivityRead = useCallback((id: string) => {
    setActivities(prev => prev.map(a => a.id === id ? { ...a, read: true } : a));
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("activities")
        .update({ read: true })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error marking database activity as read:", error);
        });
    }
  }, [isAuthenticated]);

  const deleteActivity = useCallback((id: string) => {
    setActivities(prev => prev.filter(a => a.id !== id));
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("activities")
        .delete()
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error deleting database activity:", error);
        });
    }
  }, [isAuthenticated]);

  const createBoard = useCallback((name: string, description: string, color: string) => {
    const userId = auth.currentUser?.uid;
    const id = `b${Date.now()}`;
    const lastMod = getLocalDateString();
    const newBoard: Board = { id, name, description, color, lastModified: lastMod };

    const col1Id = `c${Date.now()}1`;
    const col2Id = `c${Date.now()}2`;
    const col3Id = `c${Date.now()}3`;

    setBoards(prev => [...prev, newBoard]);
    setColumns(prev => [
      ...prev,
      { id: col1Id, title: "To Do", boardId: id },
      { id: col2Id, title: "In Progress", boardId: id },
      { id: col3Id, title: "Done", boardId: id },
    ]);

    let dbPromise: Promise<void> | undefined = undefined;

    if (userId && isAuthenticated) {
      dbPromise = (async () => {
        // 1. Insert Board (Awaited to ensure parent row exists first)
        const { error: boardErr } = await supabase.from("boards").insert({
          id,
          user_id: userId,
          name,
          description,
          color,
          last_modified: lastMod
        });
        if (boardErr) {
          console.error("Error creating board in database:", boardErr);
          throw boardErr;
        }

        // 2. Insert Columns (Awaited to ensure children exist)
        const { error: colErr } = await supabase.from("columns").insert([
          { id: col1Id, board_id: id, title: "To Do" },
          { id: col2Id, board_id: id, title: "In Progress" },
          { id: col3Id, board_id: id, title: "Done" }
        ]);
        if (colErr) {
          console.error("Error creating board columns in database:", colErr);
          throw colErr;
        }
      })();
    }

    addActivity({
      type: 'board_created',
      message: `Created board '${name}'`,
      boardName: name
    });
    return {
      board: newBoard,
      columns: [
        { id: col1Id, title: "To Do", boardId: id },
        { id: col2Id, title: "In Progress", boardId: id },
        { id: col3Id, title: "Done", boardId: id },
      ],
      dbPromise
    };
  }, [boards, columns, addActivity, isAuthenticated]);

  const deleteBoard = useCallback((id: string) => {
    setBoards(prev => prev.filter(b => b.id !== id));
    setColumns(prev => prev.filter(c => c.boardId !== id));
    setTasks(prev => prev.filter(t => t.boardId !== id));

    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("boards")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .then(({ error }) => {
          if (error) console.error("Error deleting board from database:", error);
        });
    }
  }, [isAuthenticated]);

  const updateBoard = useCallback((id: string, updates: Partial<Board>) => {
    setBoards(prev => prev.map(b => b.id === id ? { ...b, ...updates, lastModified: getLocalDateString() } : b));
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("boards")
        .update({
          name: updates.name,
          description: updates.description,
          color: updates.color,
          last_modified: getLocalDateString()
        })
        .eq("id", id)
        .eq("user_id", userId)
        .then(({ error }) => {
          if (error) console.error("Error updating board in database:", error);
        });
    }
  }, [isAuthenticated]);

  const createTask = useCallback((boardId: string, columnId: string, title: string, initialDetails?: Partial<Task>): Task => {
    const board = boards.find(b => b.id === boardId);
    const id = `t${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const newTask: Task = {
      id, 
      title, 
      description: initialDetails?.description || "", 
      priority: initialDetails?.priority || "medium",
      dueDate: initialDetails?.dueDate || "", 
      assignees: initialDetails?.assignees || [], 
      labels: initialDetails?.labels || [], 
      subtasks: initialDetails?.subtasks || [], 
      comments: 0, 
      attachments: 0,
      columnId, 
      boardId,
    };

    setTasks(prev => [...prev, newTask]);

    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("tasks").insert({
        id,
        board_id: boardId,
        column_id: columnId,
        title,
        description: initialDetails?.description || "",
        priority: initialDetails?.priority || "medium",
        due_date: initialDetails?.dueDate || "",
        assignees: initialDetails?.assignees || [],
        labels: initialDetails?.labels || [],
        subtasks: initialDetails?.subtasks || []
      }).then(({ error }) => {
        if (error) console.error("Error creating task in database:", error);
      });
    }

    addActivity({
      type: 'goal_created',
      message: `Created task '${title}'`,
      boardName: board?.name ?? "",
      goalTitle: title
    });
    return newTask;
  }, [boards, addActivity, isAuthenticated]);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    setTasks(prev => prev.map(t => {
      if (t.id === id) {
        addActivity({
          type: 'goal_edited',
          message: `Updated task '${updates.title || t.title}'`,
          goalTitle: updates.title || t.title
        });

        if (isAuthenticated) {
          supabase.from("tasks")
            .update({
              title: updates.title,
              description: updates.description,
              priority: updates.priority,
              due_date: updates.dueDate,
              assignees: updates.assignees,
              labels: updates.labels,
              subtasks: updates.subtasks,
              comments: updates.comments,
              attachments: updates.attachments,
              column_id: updates.columnId
            })
            .eq("id", id)
            .then(({ error }) => {
              if (error) console.error("Error updating database task:", error);
            });
        }

        return { ...t, ...updates };
      }
      return t;
    }));
  }, [addActivity, isAuthenticated]);

  const deleteTask = useCallback((id: string) => {
    setTasks(prev => {
      const task = prev.find(t => t.id === id);
      const board = boards.find(b => b.id === task?.boardId);
      if (task) {
        addActivity({
          type: 'goal_deleted',
          message: `Deleted task '${task.title}'`,
          boardName: board?.name ?? "",
          goalTitle: task.title
        });

        if (isAuthenticated) {
          supabase.from("tasks")
            .delete()
            .eq("id", id)
            .then(({ error }) => {
              if (error) console.error("Error deleting database task:", error);
            });
        }
      }
      return prev.filter(t => t.id !== id);
    });
  }, [boards, addActivity, isAuthenticated]);

  const moveTask = useCallback((taskId: string, toColumnId: string) => {
    setTasks(prev => {
      const task = prev.find(t => t.id === taskId);
      const toCol = columns.find(c => c.id === toColumnId);
      const board = boards.find(b => b.id === task?.boardId);
      if (task && toCol) {
        addActivity({
          type: 'goal_moved',
          message: `Moved '${task.title}' to ${toCol.title}`,
          boardName: board?.name ?? "",
          goalTitle: task.title
        });

        if (isAuthenticated) {
          supabase.from("tasks")
            .update({ column_id: toColumnId })
            .eq("id", taskId)
            .then(({ error }) => {
              if (error) console.error("Error moving task in database:", error);
            });
        }
      }
      return prev.map(t => t.id === taskId ? { ...t, columnId: toColumnId } : t);
    });
  }, [columns, boards, addActivity, isAuthenticated]);

  const addColumn = useCallback((boardId: string, title: string) => {
    const id = `c${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const newCol = { id, title, boardId };
    setColumns(prev => [...prev, newCol]);
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("columns").insert({
        id,
        board_id: boardId,
        title
      }).then(({ error }) => {
        if (error) console.error("Error creating column in database:", error);
      });
    }
    return newCol;
  }, [isAuthenticated]);

  const updateColumn = useCallback((id: string, title: string) => {
    setColumns(prev => prev.map(c => c.id === id ? { ...c, title } : c));
    if (isAuthenticated) {
      supabase.from("columns")
        .update({ title })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error updating database column:", error);
        });
    }
  }, [isAuthenticated]);

  const deleteColumn = useCallback((id: string) => {
    setColumns(prev => prev.filter(c => c.id !== id));
    setTasks(prev => prev.filter(t => t.columnId !== id));
    if (isAuthenticated) {
      supabase.from("columns")
        .delete()
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error deleting database column:", error);
        });
    }
  }, [isAuthenticated]);

  // Goal Tracker Methods
  const addGoal = useCallback((goal: Omit<Goal, "id">) => {
    const userId = auth.currentUser?.uid;
    const newId = `g${Date.now()}_${Math.random().toString(36).substr(2,9)}`;
    const newGoal = { id: newId, ...goal };

    setGoals(prev => [newGoal, ...prev]);

    if (userId && isAuthenticated) {
      supabase.from("goals").insert({
        id: newId,
        user_id: userId,
        title: goal.title,
        category: goal.category,
        priority: goal.priority,
        completed: goal.completed,
        date: goal.date,
        notes: goal.notes,
        streak_id: goal.streakId,
        status: goal.status
      }).then(({ error }) => {
        if (error) console.error("Error saving goal in database:", error);
      });
    }

    addActivity({
      type: 'goal_created',
      message: `Created task '${goal.title}'`,
      goalTitle: goal.title
    });
  }, [addActivity, isAuthenticated]);

  const updateGoal = useCallback((id: string, updates: Partial<Goal>) => {
    setGoals(prev => prev.map(g => {
      if (g.id === id) {
        if (updates.completed !== undefined && updates.completed !== g.completed) {
          addActivity({
            type: 'goal_completed',
            message: updates.completed ? `Completed '${g.title}'` : `Reopened '${g.title}'`,
            goalTitle: g.title
          });
        } else if (updates.status !== undefined && updates.status !== g.status) {
          const stageName = customConfig.boardStages.find(s => s.id === updates.status)?.name || updates.status;
          addActivity({
            type: 'goal_moved',
            message: `Moved '${g.title}' to ${stageName}`,
            goalTitle: g.title
          });
        } else if (updates.title !== undefined && updates.title !== g.title) {
          addActivity({
            type: 'goal_edited',
            message: `Updated '${updates.title}'`,
            goalTitle: updates.title
          });
        }

        if (isAuthenticated) {
          supabase.from("goals").update({
            title: updates.title,
            category: updates.category,
            priority: updates.priority,
            completed: updates.completed,
            date: updates.date,
            notes: updates.notes,
            streak_id: updates.streakId,
            status: updates.status
          }).eq("id", id).then(({ error }) => {
            if (error) console.error("Error updating goal in database:", error);
          });
        }

        return { ...g, ...updates };
      }
      return g;
    }));
  }, [addActivity, customConfig.boardStages, isAuthenticated]);

  const deleteGoal = useCallback((id: string) => {
    setGoals(prev => {
      const g = prev.find(x => x.id === id);
      if (g) {
        addActivity({
          type: 'goal_deleted',
          message: `Deleted '${g.title}'`,
          goalTitle: g.title
        });

        if (isAuthenticated) {
          supabase.from("goals").delete().eq("id", id).then(({ error }) => {
            if (error) console.error("Error deleting goal from database:", error);
          });
        }
      }
      return prev.filter(x => x.id !== id);
    });
  }, [addActivity, isAuthenticated]);

  const toggleGoal = useCallback((id: string) => {
    setGoals(prev => prev.map(g => {
      if (g.id === id) {
        const nextCompleted = !g.completed;
        addActivity({
          type: 'goal_completed',
          message: nextCompleted ? `Completed '${g.title}'` : `Reopened '${g.title}'`,
          goalTitle: g.title
        });

        if (isAuthenticated) {
          supabase.from("goals").update({
            completed: nextCompleted,
            status: nextCompleted ? "done" : "todo"
          }).eq("id", id).then(({ error }) => {
            if (error) console.error("Error toggling database goal completed:", error);
          });
        }

        return { ...g, completed: nextCompleted, status: nextCompleted ? "done" : "todo" };
      }
      return g;
    }));
  }, [addActivity, isAuthenticated]);

  const carryForwardGoal = useCallback((id: string) => {
    const userId = auth.currentUser?.uid;
    setGoals(prev => {
      const goal = prev.find(g => g.id === id);
      if (goal) {
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const newId = `g${Date.now()}_${Math.random().toString(36).substr(2,9)}`;
        const updated = [{
          ...goal,
          id: newId,
          date: todayStr,
          completed: false,
          status: "todo"
        }, ...prev];

        if (userId && isAuthenticated) {
          supabase.from("goals").insert({
            id: newId,
            user_id: userId,
            title: goal.title,
            category: goal.category,
            priority: goal.priority,
            completed: false,
            date: todayStr,
            notes: goal.notes,
            streak_id: goal.streakId,
            status: "todo"
          }).then(({ error }) => {
            if (error) console.error("Error saving carried forward goal in database:", error);
          });
        }

        addActivity({
          type: 'carried_forward',
          message: `Carried forward '${goal.title}'`,
          goalTitle: goal.title
        });
        return updated;
      }
      return prev;
    });
  }, [addActivity, isAuthenticated]);

  const addTemplate = useCallback((
    name: string,
    description: string,
    items: { title: string; category: string; priority: string; notes: string }[]
  ) => {
    const userId = auth.currentUser?.uid;
    const templateId = `gt${Date.now()}`;
    const newItems: GoalTemplateItem[] = items.map((item, index) => ({
      id: `gti${Date.now()}-${index}`,
      template_id: templateId,
      title: item.title,
      category: item.category,
      priority: item.priority,
      notes: item.notes
    }));

    const newTemplate: GoalTemplate = {
      id: templateId,
      user_id: userId,
      name,
      description,
      items: newItems
    };

    setTemplates(prev => [newTemplate, ...prev]);

    if (userId && isAuthenticated) {
      supabase.from("goal_templates").insert({
        id: templateId,
        user_id: userId,
        name,
        description
      }).then(({ error }) => {
        if (error) {
          console.error("Error inserting template into database:", error);
          return;
        }

        const dbItems = newItems.map(item => ({
          id: item.id,
          template_id: item.template_id,
          title: item.title,
          category: item.category,
          priority: item.priority,
          notes: item.notes
        }));

        supabase.from("goal_template_items").insert(dbItems).then(({ error: itemsError }) => {
          if (itemsError) console.error("Error inserting template items:", itemsError);
        });
      });
    }
  }, [isAuthenticated]);

  const updateTemplate = useCallback((
    id: string,
    name: string,
    description: string,
    items: { title: string; category: string; priority: string; notes: string }[]
  ) => {
    const userId = auth.currentUser?.uid;
    const newItems: GoalTemplateItem[] = items.map((item, index) => ({
      id: `gti${Date.now()}-${index}`,
      template_id: id,
      title: item.title,
      category: item.category,
      priority: item.priority,
      notes: item.notes
    }));

    setTemplates(prev => prev.map(t => t.id === id ? { ...t, name, description, items: newItems } : t));

    if (userId && isAuthenticated) {
      supabase.from("goal_templates").update({
        name,
        description
      }).eq("id", id).then(({ error }) => {
        if (error) {
          console.error("Error updating template container:", error);
          return;
        }

        supabase.from("goal_template_items").delete().eq("template_id", id).then(({ error: deleteError }) => {
          if (deleteError) {
            console.error("Error deleting old template items:", deleteError);
            return;
          }

          const dbItems = newItems.map(item => ({
            id: item.id,
            template_id: item.template_id,
            title: item.title,
            category: item.category,
            priority: item.priority,
            notes: item.notes
          }));

          supabase.from("goal_template_items").insert(dbItems).then(({ error: insertError }) => {
            if (insertError) console.error("Error inserting updated template items:", insertError);
          });
        });
      });
    }
  }, [isAuthenticated]);

  const deleteTemplate = useCallback((id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
    if (isAuthenticated) {
      supabase.from("goal_templates")
        .delete()
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error deleting database template:", error);
        });
    }
  }, [isAuthenticated]);

  const setDayMetadata = useCallback((date: string, metadata: Partial<DayMetadata>) => {
    const userId = auth.currentUser?.uid;
    setDailyMetadata(prev => {
      const existing = prev[date] || {};
      const updatedValue = { ...existing, ...metadata };

      if (userId && isAuthenticated) {
        supabase.from("day_metadata").upsert({
          user_id: userId,
          date: date,
          mood: updatedValue.mood,
          energy: updatedValue.energy
        }).then(({ error }) => {
          if (error) console.error("Error saving day metadata in database:", error);
        });
      }

      return {
        ...prev,
        [date]: updatedValue
      };
    });
  }, [isAuthenticated]);

  // --- Streak Goals Methods ---
  const generateMissingStreakInstances = useCallback((streak: StreakGoal, currentGoals: Goal[]) => {
    if (!streak.active) return [];

    const newGoals: Goal[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = format(today, "yyyy-MM-dd");

    const start = new Date(streak.startDate + "T00:00:00");
    const end = new Date(streak.endDate + "T00:00:00");

    // Check if today is within the streak active range
    if (today < start || today > end) return [];

    const dayOfWeek = today.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat

    let shouldGenerate = false;
    if (streak.frequency === 'daily') shouldGenerate = true;
    else if (streak.frequency === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) shouldGenerate = true;
    else if (streak.frequency === 'weekends' && (dayOfWeek === 0 || dayOfWeek === 6)) shouldGenerate = true;
    else if (streak.frequency === 'custom' && streak.customDays?.includes(dayOfWeek)) shouldGenerate = true;

    if (shouldGenerate) {
      const exists = currentGoals.some(g => g.streakId === streak.id && g.date === todayStr);
      if (!exists) {
        newGoals.push({
          id: `g${Date.now()}_${Math.random().toString(36).substr(2,9)}`,
          title: streak.title,
          category: streak.category,
          priority: streak.priority,
          notes: streak.notes,
          completed: false,
          streakId: streak.id,
          date: todayStr,
          status: "todo"
        });
      }
    }
    return newGoals;
  }, []);

  const addChecklist = useCallback((checklist: Omit<Checklist, "id" | "createdAt">) => {
    const userId = auth.currentUser?.uid;
    const newId = `ch_${Date.now()}_${Math.random().toString(36).substr(2,9)}`;
    const newChecklist: Checklist = {
      ...checklist,
      id: newId,
      createdAt: new Date().toISOString()
    };
    setChecklists(prev => [newChecklist, ...prev]);

    if (userId && isAuthenticated) {
      supabase.from("checklists").insert({
        id: newId,
        user_id: userId,
        title: checklist.title,
        due_date: checklist.dueDate,
        assignee: checklist.assignee,
        items: checklist.items,
        created_at: newChecklist.createdAt
      }).then(({ error }) => {
        if (error) console.error("Error saving checklist in database:", error);
      });
    }

    addActivity({
      type: 'checklist_created',
      message: `Created checklist '${checklist.title}'`,
      goalTitle: checklist.title
    });
  }, [addActivity, isAuthenticated, setChecklists]);

  const updateChecklist = useCallback((id: string, updates: Partial<Checklist>) => {
    setChecklists(prev => prev.map(c => {
      if (c.id === id) {
        const updated = { ...c, ...updates };

        if (isAuthenticated) {
          supabase.from("checklists").update({
            title: updated.title,
            due_date: updated.dueDate,
            assignee: updated.assignee,
            items: updated.items
          }).eq("id", id).then(({ error }) => {
            if (error) console.error("Error updating checklist in database:", error);
          });
        }

        // Log activity for checklist item completion or other edits
        addActivity({
          type: 'checklist_updated',
          message: `Updated checklist '${updated.title}'`,
          goalTitle: updated.title
        });

        return updated;
      }
      return c;
    }));
  }, [addActivity, isAuthenticated, setChecklists]);

  const deleteChecklist = useCallback((id: string) => {
    setChecklists(prev => {
      const c = prev.find(x => x.id === id);
      if (c) {
        if (isAuthenticated) {
          supabase.from("checklists").delete().eq("id", id).then(({ error }) => {
            if (error) console.error("Error deleting checklist from database:", error);
          });
        }

        addActivity({
          type: 'checklist_deleted',
          message: `Deleted checklist '${c.title}'`,
          goalTitle: c.title
        });
      }
      return prev.filter(x => x.id !== id);
    });
  }, [addActivity, isAuthenticated, setChecklists]);

  const addStreakGoal = useCallback((streakGoal: Omit<StreakGoal, "id" | "createdAt">) => {
    const userId = auth.currentUser?.uid;
    const newId = `sg${Date.now()}`;
    const newStreak: StreakGoal = {
      ...streakGoal,
      id: newId,
      createdAt: new Date().toISOString()
    };
    setStreakGoals(prev => [...prev, newStreak]);

    if (userId && isAuthenticated) {
      supabase.from("streak_goals").insert({
        id: newId,
        user_id: userId,
        title: streakGoal.title,
        category: streakGoal.category,
        priority: streakGoal.priority,
        notes: streakGoal.notes,
        start_date: streakGoal.startDate,
        end_date: streakGoal.endDate,
        frequency: streakGoal.frequency,
        custom_days: streakGoal.customDays || [],
        active: streakGoal.active
      }).then(({ error }) => {
        if (error) console.error("Error creating streak goal in database:", error);
      });
    }
  }, [isAuthenticated]);

  const updateStreakGoal = useCallback((id: string, updates: Partial<StreakGoal>) => {
    setStreakGoals(prev => prev.map(sg => sg.id === id ? { ...sg, ...updates } : sg));

    if (isAuthenticated) {
      supabase.from("streak_goals")
        .update({
          title: updates.title,
          category: updates.category,
          priority: updates.priority,
          notes: updates.notes,
          start_date: updates.startDate,
          end_date: updates.endDate,
          frequency: updates.frequency,
          custom_days: updates.customDays,
          active: updates.active
        })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error updating streak goal in database:", error);
        });
    }
  }, [isAuthenticated]);

  const deleteStreakGoal = useCallback((id: string) => {
    setStreakGoals(prev => prev.filter(sg => sg.id !== id));
    const todayStr = getLocalDateString();
    setGoals(prev => prev.filter(g => !(g.streakId === id && g.date >= todayStr && !g.completed)));

    if (isAuthenticated) {
      supabase.from("streak_goals")
        .delete()
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error deleting streak goal from database:", error);
        });

      supabase.from("goals")
        .delete()
        .eq("streak_id", id)
        .gte("date", todayStr)
        .eq("completed", false)
        .then(({ error }) => {
          if (error) console.error("Error deleting associated goals from database:", error);
        });
    }
  }, [isAuthenticated]);

  const regenerateAllStreakGoals = useCallback(() => {
    if (isLoadingGoals || isLoadingStreakGoals) {
      console.log("[Streak Gen] Waiting for goals or streak goals to finish loading...");
      return;
    }

    setGoals(prevGoals => {
      let newlyGenerated: Goal[] = [];
      streakGoals.forEach(sg => {
        newlyGenerated = [...newlyGenerated, ...generateMissingStreakInstances(sg, [...prevGoals, ...newlyGenerated])];
      });
      if (newlyGenerated.length === 0) return prevGoals;

      // Optimistic background save of all newly generated goals to Supabase
      const userId = auth.currentUser?.uid;
      if (userId && isAuthenticated && newlyGenerated.length > 0) {
        const rows = newlyGenerated.map(g => ({
          id: g.id,
          user_id: userId,
          title: g.title,
          category: g.category,
          priority: g.priority,
          completed: g.completed,
          date: g.date,
          notes: g.notes,
          streak_id: g.streakId,
          status: g.status
        }));
        
        supabase.from("goals")
          .upsert(rows, { onConflict: "streak_id, date" })
          .then(({ error }) => {
            if (error) console.error("Error saving regenerated streak instances to database:", error);
          });
      }

      return [...newlyGenerated, ...prevGoals];
    });
  }, [streakGoals, generateMissingStreakInstances, isAuthenticated, isLoadingGoals, isLoadingStreakGoals]);

  // One-time cleanup script for duplicate streak goals
  useEffect(() => {
    if (!isAuthenticated || !uid) return;

    const runCleanup = async () => {
      try {
        console.log("[Cleanup] Checking for duplicate streak goals in database...");
        const { data: allGoals, error } = await supabase
          .from("goals")
          .select("*")
          .eq("user_id", uid);

        if (error) {
          console.error("[Cleanup] Error fetching goals for cleanup:", error.message);
          return;
        }

        if (!allGoals || allGoals.length === 0) {
          console.log("[Cleanup] No goals found to clean up.");
          return;
        }

        // Group by streak_id + date
        const groups: Record<string, typeof allGoals> = {};
        allGoals.forEach(g => {
          if (!g.streak_id) return;
          const key = `${g.streak_id}_${g.date}`;
          if (!groups[key]) groups[key] = [];
          groups[key].push(g);
        });

        const toDeleteIds: string[] = [];
        Object.keys(groups).forEach(key => {
          const group = groups[key];
          if (group.length > 1) {
            // Sort group: completed DESC (true first), then created_at ASC (earliest first)
            group.sort((a, b) => {
              if (a.completed && !b.completed) return -1;
              if (!a.completed && b.completed) return 1;
              return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            });

            // Keep the first (best) goal, delete the rest
            const rest = group.slice(1);
            rest.forEach(r => toDeleteIds.push(r.id));
          }
        });

        if (toDeleteIds.length > 0) {
          console.log(`[Cleanup] Deleting ${toDeleteIds.length} duplicate goals from database...`);
          const { error: deleteError } = await supabase
            .from("goals")
            .delete()
            .in("id", toDeleteIds);

          if (deleteError) {
            console.error("[Cleanup] Error deleting duplicate goals:", deleteError.message);
          } else {
            console.log(`[Cleanup] Cleaned up ${toDeleteIds.length} duplicate goal entries successfully.`);
            toast.success(`Automatically cleaned up ${toDeleteIds.length} duplicate streak goals.`);
            
            // Optimistically update local state so the UI reflects it immediately
            setGoals(prev => prev.filter(g => !toDeleteIds.includes(g.id)));
          }
        } else {
          console.log("[Cleanup] No duplicate streak goals found in database.");
        }
      } catch (err) {
        console.error("[Cleanup] Unexpected error running cleanup:", err);
      }
    };

    runCleanup();
  }, [isAuthenticated, uid, setGoals]);

  const setGroqApiKey = useCallback((key: string) => {
    setGroqApiKeyInternal(key);
    const userId = auth.currentUser?.uid;
    if (userId && isAuthenticated) {
      supabase.from("user_preferences").upsert({
        id: userId,
        groq_api_key: key
      }).then(({ error }) => {
        if (error) console.error("Error saving Groq key in database:", error);
      });
    }
  }, [isAuthenticated]);

  // Run regeneration on load and whenever streakGoals changes
  useEffect(() => {
    regenerateAllStreakGoals();
  }, [streakGoals, regenerateAllStreakGoals]);

  return (
    <AppContext.Provider value={{
      boards, columns, tasks, activity, theme, checklists,
      createBoard, updateBoard, deleteBoard, createTask, updateTask, deleteTask, moveTask,
      addColumn, updateColumn, deleteColumn, setTheme, getAvatarColor, avatarColors: avatarColorMap,
      goals, streakGoals, templates, dailyMetadata, groqApiKey, aiFeaturesConfig, customConfig,
      addGoal, updateGoal, deleteGoal, toggleGoal, carryForwardGoal, addTemplate, updateTemplate, deleteTemplate, setDayMetadata,
      addStreakGoal, updateStreakGoal, deleteStreakGoal, regenerateAllStreakGoals, generateMissingStreakInstances,
      addChecklist, updateChecklist, deleteChecklist,
      setGroqApiKey, toggleAiFeature, updateCustomConfig,
      userProfile, updateUserProfile,
      activities, addActivity, markAllActivitiesAsRead, markActivityRead, deleteActivity,
      isLoadingData
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}

