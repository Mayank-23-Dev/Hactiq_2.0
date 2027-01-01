// src/app/store.tsx
import React, { createContext, useContext, useState, useCallback, useEffect, useMemo } from "react";
import { useTheme } from "next-themes";
import { useAuth } from "../contexts/AuthContext";
import { format, subDays, subMonths, eachDayOfInterval, startOfMonth } from "date-fns";
import { supabase, getAuthUser } from "../lib/supabase";
import { useRealtimeTable } from "../hooks/useRealtimeTable";
import { enqueueOfflineOp, flushOfflineQueue } from "../lib/offlineQueue";
import { toast } from "sonner";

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
  startValue?: number;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  precision?: number;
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
  startValue?: number;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  precision?: number;
}

export interface GoalTemplate {
  id: string;
  user_id?: string;
  name: string;
  description?: string;
  dueDate?: string;
  shareCode?: string;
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
  inviteCode?: string;
  inviteRole?: 'editor' | 'viewer';
  userId?: string;
  ownerName?: string;
  ownerEmail?: string;
  ownerAvatar?: string;
  publicViewEnabled?: boolean;
  publicShareCode?: string;
}

export interface BoardMember {
  id: string;
  boardId: string;
  userId?: string;
  email?: string;
  role: 'editor' | 'viewer';
  status: 'pending' | 'accepted';
  invitedBy?: string;
  name?: string;
  avatar?: string;
  avatarUrl?: string;
  createdAt?: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  commentText: string;
  createdAt: string;
  userName?: string;
  userAvatar?: string;
  userAvatarUrl?: string;
}

export interface DashboardShare {
  id: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  ownerAvatar?: string;
  ownerAvatarUrl?: string;
  sharedWithEmail: string;
  createdAt: string;
}

export interface FriendDashboardData {
  ownerProfile: UserProfile;
  boards: Board[];
  columns: Column[];
  tasks: Task[];
  goals: Goal[];
  streakGoals: StreakGoal[];
  checklists: Checklist[];
  dailyMetadata: Record<string, DayMetadata>;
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

const todayStr = getLocalDateString();
const yesterdayStr = getLocalDateString(subDays(new Date(), 1));

const initialGoals: Goal[] = [
  { id: "g1", title: "Morning Exercise", category: "Health", priority: "high", completed: false, date: todayStr, notes: "Daily workout", status: "todo" },
  { id: "g2", title: "Learn 5 new JS patterns", category: "Learning", priority: "medium", completed: false, date: todayStr, notes: "", status: "todo" },
  { id: "g3", title: "Complete Project Report", category: "Work", priority: "high", completed: true, date: yesterdayStr, notes: "Sent to boss.", status: "done" },
  { id: "g4", title: "Read 20 pages", category: "Personal", priority: "low", completed: false, date: yesterdayStr, notes: "", status: "todo" }
];

const initialTemplates: GoalTemplate[] = [
  {
    id: "gt1",
    name: "Morning Focus & Fitness",
    description: "Daily quantitative health & learning routine",
    items: [
      { id: "gti1", template_id: "gt1", title: "Morning Run", category: "Health", priority: "high", notes: "Target distance in kilometers", startValue: 0, targetValue: 5, currentValue: 0, unit: "km", precision: 0.5 },
      { id: "gti2", template_id: "gt1", title: "Read Technical Book", category: "Learning", priority: "medium", notes: "Pages per day", startValue: 0, targetValue: 30, currentValue: 0, unit: "pages", precision: 1 },
      { id: "gti3", template_id: "gt1", title: "Hydration Intake", category: "Health", priority: "medium", notes: "Water intake tracking", startValue: 0, targetValue: 3, currentValue: 0, unit: "liters", precision: 0.25 }
    ]
  },
  {
    id: "gt2",
    name: "Productivity Sprint",
    description: "Deep work hours and task completion pipeline",
    items: [
      { id: "gti4", template_id: "gt2", title: "Deep Work Sessions", category: "Work", priority: "high", notes: "Focus hours without distractions", startValue: 0, targetValue: 4, currentValue: 0, unit: "hours", precision: 0.5 },
      { id: "gti5", template_id: "gt2", title: "Process Pull Requests", category: "Work", priority: "medium", notes: "Code reviews completed", startValue: 0, targetValue: 5, currentValue: 0, unit: "PRs", precision: 1 }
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
  checklists: Checklist[];
  // Dashboard Sharing / Friends
  dashboardShares: DashboardShare[];
  sharedWithMeDashboards: DashboardShare[];
  viewingFriendDashboard: DashboardShare | null;
  friendDashboardData: FriendDashboardData | null;
  isLoadingFriendDashboard: boolean;
  isFriendView: boolean;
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
  updateGoalProgress: (id: string, currentValue: number) => void;
  deleteGoal: (id: string) => void;
  toggleGoal: (id: string) => void;
  carryForwardGoal: (id: string) => void;
  // Streak Goals
  addStreakGoal: (streakGoal: Omit<StreakGoal, "id" | "createdAt">) => void;
  updateStreakGoal: (id: string, updates: Partial<StreakGoal>) => void;
  deleteStreakGoal: (id: string) => void;
  regenerateAllStreakGoals: () => void;
  generateMissingStreakInstances: (streak: StreakGoal, currentGoals: Goal[]) => Goal[];
  // Collaboration & Team Members
  boardMembers: Record<string, BoardMember[]>;
  fetchBoardMembers: (boardId: string) => Promise<BoardMember[]>;
  inviteMemberToBoard: (boardId: string, email: string, role?: 'editor' | 'viewer') => Promise<void>;
  removeMemberFromBoard: (boardId: string, memberId: string) => Promise<void>;
  getBoardInviteLink: (boardId: string) => string;
  updateBoardInviteRole: (boardId: string, role: 'editor' | 'viewer') => Promise<void>;
  joinBoardByInviteCode: (inviteCode: string) => Promise<{ success: boolean; boardId?: string; error?: string }>;
  getBoardRole: (boardId: string) => 'owner' | 'editor' | 'viewer';
  getBoardPublicShareLink: (boardId: string) => string;
  toggleBoardPublicView: (boardId: string, enabled: boolean) => Promise<{ success: boolean; shareLink?: string }>;
  getPublicBoardView: (shareCode: string) => Promise<{ board: Board; columns: Column[]; tasks: Task[] } | null>;
  // Task Comments
  taskComments: Record<string, TaskComment[]>;
  fetchTaskComments: (taskId: string) => Promise<TaskComment[]>;
  addTaskComment: (taskId: string, commentText: string) => Promise<TaskComment | null>;
  deleteTaskComment: (commentId: string, taskId: string) => Promise<void>;
  // Templates & Metadata
  addTemplate: (name: string, description: string, items: { 
    title: string; 
    category: string; 
    priority: string; 
    notes: string; 
    startValue?: number;
    targetValue?: number;
    currentValue?: number;
    unit?: string;
    precision?: number;
  }[], dueDate?: string) => void;
  updateTemplate: (id: string, name: string, description: string, items: { 
    title: string; 
    category: string; 
    priority: string; 
    notes: string; 
    startValue?: number;
    targetValue?: number;
    currentValue?: number;
    unit?: string;
    precision?: number;
  }[], dueDate?: string) => void;
  updateTemplateItemProgress: (templateId: string, itemId: string, currentValue: number) => void;
  deleteTemplate: (id: string) => void;
  getTemplateShareLink: (templateId: string) => string;
  getSharedTemplate: (shareCodeOrId: string) => Promise<GoalTemplate | null>;
  importSharedTemplate: (template: GoalTemplate) => Promise<void>;
  setDayMetadata: (date: string, metadata: Partial<DayMetadata>) => void;
  // Checklists
  addChecklist: (checklist: Omit<Checklist, "id" | "createdAt">) => void;
  updateChecklist: (id: string, updates: Partial<Checklist>) => void;
  deleteChecklist: (id: string) => void;
  // Dashboard Sharing / Friends
  shareDashboardWithEmail: (email: string) => Promise<{ success: boolean; message: string }>;
  revokeDashboardShare: (shareId: string) => Promise<void>;
  switchToFriendDashboard: (share: DashboardShare) => Promise<void>;
  switchToPersonalDashboard: () => void;
  refreshDashboardShares: () => Promise<void>;
  fetchFriendBoardDetails: (boardId: string) => Promise<{ board: Board; columns: Column[]; tasks: Task[] } | null>;
  // AI Config
  setGroqApiKey: (key: string) => void;
  toggleAiFeature: (featureKey: string, enabled: boolean) => void;
  updateCustomConfig: (updates: Partial<CustomConfig>) => void;
  // User Profile
  updateUserProfile: (profile: Partial<UserProfile>) => void;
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

  // --- Dashboard Sharing & Friend Dashboard State ---
  const [mySharedDashboards, setMySharedDashboards] = useState<DashboardShare[]>(() => safeParse("gt_my_dashboard_shares", []));
  const [sharedWithMeDashboards, setSharedWithMeDashboards] = useState<DashboardShare[]>(() => safeParse("gt_shared_with_me_dashboards", []));
  const [viewingFriendDashboard, setViewingFriendDashboard] = useState<DashboardShare | null>(() => safeParse("gt_viewing_friend_dashboard", null));
  const [friendDashboardData, setFriendDashboardData] = useState<FriendDashboardData | null>(() => safeParse("gt_friend_dashboard_data", null));
  const [isLoadingFriendDashboard, setIsLoadingFriendDashboard] = useState<boolean>(false);

  const isFriendView = Boolean(viewingFriendDashboard && friendDashboardData);

  const guardFriendView = useCallback(() => {
    if (isFriendView) {
      toast.info("Viewer mode: You have read-only access to this dashboard.");
      return true;
    }
    return false;
  }, [isFriendView]);

  const { data: boards, setData: setBoards, isLoading: isLoadingBoards } = useRealtimeTable<Board>(
    "boards",
    uid,
    {
      guestData: (() => {
        const cached = safeParse("gt_boards", initialBoards);
        if (uid && Array.isArray(cached)) {
          return cached.filter((b: any) => !b.userId || b.userId === uid);
        }
        return cached;
      })(),
      customFetch: async (userId: string) => {
        // 1. Boards owned by this user
        const { data: owned, error: ownedErr } = await supabase
          .from("boards")
          .select("*")
          .eq("user_id", userId);

        if (ownedErr) console.error("Error fetching owned boards:", ownedErr);

        // 2. Boards where user is an accepted collaborator
        const { data: memberships, error: memErr } = await supabase
          .from("board_members")
          .select("board_id")
          .eq("user_id", userId)
          .eq("status", "accepted");

        if (memErr) console.error("Error fetching memberships:", memErr);

        const sharedBoardIds = (memberships || []).map((m: any) => m.board_id);

        let shared: any[] = [];
        if (sharedBoardIds.length > 0) {
          const { data: sharedData, error: sharedErr } = await supabase
            .from("boards")
            .select("*")
            .in("id", sharedBoardIds);

          if (sharedErr) console.error("Error fetching shared boards:", sharedErr);
          shared = sharedData || [];
        }

        // Combine and deduplicate
        const map = new Map<string, any>();
        (owned || []).forEach((b: any) => map.set(b.id, b));
        shared.forEach((b: any) => map.set(b.id, b));

        return Array.from(map.values());
      },
      filterField: null,
      shouldAcceptRow: () => true,
      mapRow: (b: any) => ({
        id: b.id,
        name: b.name,
        description: b.description || "",
        color: b.color || "#6366f1",
        lastModified: b.last_modified,
        inviteCode: b.invite_code,
        inviteRole: b.invite_role || "editor",
        userId: b.user_id,
        ownerName: b.owner_name,
        ownerEmail: b.owner_email,
        ownerAvatar: b.owner_avatar,
        publicViewEnabled: !!b.public_view_enabled,
        publicShareCode: b.public_share_code
      })
    }
  );

  const { data: columns, setData: setColumns, isLoading: isLoadingColumns } = useRealtimeTable<Column>(
    "columns",
    uid,
    {
      filterField: null,
      shouldAcceptRow: () => true,
      guestData: safeParse("gt_columns", initialColumns),
      customFetch: async (userId: string) => {
        const { data: owned } = await supabase.from("boards").select("id").eq("user_id", userId);
        const { data: mems } = await supabase.from("board_members").select("board_id").eq("user_id", userId).eq("status", "accepted");
        const allowedBoardIds = Array.from(new Set([
          ...(owned || []).map((b: any) => b.id),
          ...(mems || []).map((m: any) => m.board_id)
        ]));
        if (allowedBoardIds.length === 0) return [];
        const { data } = await supabase.from("columns").select("*").in("board_id", allowedBoardIds);
        return data || [];
      },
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
      filterField: null,
      shouldAcceptRow: () => true,
      guestData: safeParse("gt_tasks", initialTasks),
      customFetch: async (userId: string) => {
        const { data: owned } = await supabase.from("boards").select("id").eq("user_id", userId);
        const { data: mems } = await supabase.from("board_members").select("board_id").eq("user_id", userId).eq("status", "accepted");
        const allowedBoardIds = Array.from(new Set([
          ...(owned || []).map((b: any) => b.id),
          ...(mems || []).map((m: any) => m.board_id)
        ]));
        if (allowedBoardIds.length === 0) return [];
        const { data } = await supabase.from("tasks").select("*").in("board_id", allowedBoardIds);
        return data || [];
      },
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

  // Listen for board membership changes to sync shared boards in real-time
  useEffect(() => {
    if (!uid || !isAuthenticated) return;

    const channel = supabase
      .channel(`rt-my-memberships-${uid}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "board_members",
          filter: `user_id=eq.${uid}`
        },
        async () => {
          try {
            const { data: owned } = await supabase.from("boards").select("*").eq("user_id", uid);
            const { data: mems } = await supabase.from("board_members").select("board_id").eq("user_id", uid).eq("status", "accepted");
            const memIds = (mems || []).map((m: any) => m.board_id);
            let shared: any[] = [];
            if (memIds.length > 0) {
              const { data: s } = await supabase.from("boards").select("*").in("id", memIds);
              shared = s || [];
            }
            const map = new Map<string, any>();
            (owned || []).forEach((b: any) => map.set(b.id, b));
            shared.forEach((b: any) => map.set(b.id, b));
            const newBoards: Board[] = Array.from(map.values()).map((b: any) => ({
              id: b.id,
              name: b.name,
              description: b.description || "",
              color: b.color || "#6366f1",
              lastModified: b.last_modified,
              inviteCode: b.invite_code,
              inviteRole: b.invite_role || "editor",
              userId: b.user_id,
              ownerName: b.owner_name,
              ownerEmail: b.owner_email,
              ownerAvatar: b.owner_avatar
            }));
            setBoards(newBoards);
          } catch (e) {
            console.error("Error refreshing shared boards:", e);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [uid, isAuthenticated, setBoards]);

  const { data: goals, setData: setGoals, isLoading: isLoadingGoals } = useRealtimeTable<Goal>(
    "goals",
    uid,
    {
      orderByField: "created_at",
      orderDescending: true,
      guestData: safeParse("gt_goals", initialGoals).filter((g: any) => !g.date || g.date >= format(subMonths(new Date(), 13), "yyyy-MM-dd")),
      customFetch: async (userId: string) => {
        const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
        const { data, error } = await supabase
          .from("goals")
          .select("*")
          .eq("user_id", userId)
          .gte("date", cutoffDateStr)
          .order("created_at", { ascending: false });
        if (error) throw error;
        return data || [];
      },
      shouldAcceptRow: (row: any) => {
        const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
        return !row.date || row.date >= cutoffDateStr;
      },
      mapRow: (g: any) => ({
        id: g.id,
        title: g.title,
        category: g.category || "Other",
        priority: g.priority || "medium",
        completed: g.completed,
        date: g.date,
        notes: g.notes || "",
        streakId: g.streak_id || undefined,
        status: g.status || "todo",
        startValue: g.start_value !== null && g.start_value !== undefined ? Number(g.start_value) : undefined,
        targetValue: g.target_value !== null && g.target_value !== undefined ? Number(g.target_value) : undefined,
        currentValue: g.current_value !== null && g.current_value !== undefined ? Number(g.current_value) : (g.start_value !== null && g.start_value !== undefined ? Number(g.start_value) : undefined),
        unit: g.unit || "",
        precision: g.precision !== null && g.precision !== undefined ? Number(g.precision) : 1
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

  // Goal Templates are strictly scoped to the signed-in user (never leak other users' shared templates)
  const { data: rawTemplates, setData: setRawTemplates, isLoading: isLoadingTemplates } = useRealtimeTable<any>(
    "goal_templates",
    uid,
    {
      filterField: "user_id",
      shouldAcceptRow: (row: any) => !uid || row.user_id === uid,
      guestData: safeParse("gt_templates", initialTemplates),
      mapRow: (t: any) => ({
        id: t.id,
        user_id: t.user_id,
        name: t.name,
        description: t.description || "",
        dueDate: t.due_date || "",
        shareCode: t.share_code || "",
        items: Array.isArray(t.items) ? t.items : undefined
      })
    }
  );

  const { data: templateItems, setData: setTemplateItems, isLoading: isLoadingTemplateItems } = useRealtimeTable<any>(
    "goal_template_items",
    uid,
    {
      filterField: null,
      shouldAcceptRow: () => true,
      customFetch: async (userId: string) => {
        const { data: owned } = await supabase
          .from("goal_templates")
          .select("id")
          .eq("user_id", userId);
        const ownedIds = (owned || []).map((t: any) => t.id);
        if (ownedIds.length === 0) return [];
        const { data } = await supabase
          .from("goal_template_items")
          .select("*")
          .in("template_id", ownedIds);
        return data || [];
      },
      guestData: [],
      mapRow: (item: any) => ({
        id: item.id,
        template_id: item.template_id,
        title: item.title,
        category: item.category || "Other",
        priority: item.priority || "medium",
        notes: item.notes || "",
        startValue: item.start_value !== null && item.start_value !== undefined ? Number(item.start_value) : undefined,
        targetValue: item.target_value !== null && item.target_value !== undefined ? Number(item.target_value) : undefined,
        currentValue: item.current_value !== null && item.current_value !== undefined ? Number(item.current_value) : (item.start_value !== null && item.start_value !== undefined ? Number(item.start_value) : undefined),
        unit: item.unit || "",
        precision: item.precision !== null && item.precision !== undefined ? Number(item.precision) : 1
      })
    }
  );

  const [templates, setTemplates] = useState<GoalTemplate[]>(() => {
    const deletedIds = new Set<string>(safeParse("gt_deleted_templates", []));
    const cached = safeParse<GoalTemplate[]>("gt_templates", initialTemplates);
    return (Array.isArray(cached) ? cached : initialTemplates).filter(t => t && t.id && !deletedIds.has(t.id));
  });

  useEffect(() => {
    const deletedIds = new Set<string>(safeParse("gt_deleted_templates", []));

    if (!isAuthenticated) {
      const cached = safeParse<GoalTemplate[]>("gt_templates", initialTemplates);
      setTemplates((Array.isArray(cached) ? cached : initialTemplates).filter(t => t && t.id && !deletedIds.has(t.id)));
      return;
    }

    // Never wipe templates if initial query is still in flight and rawTemplates hasn't populated
    if (isLoadingTemplates && rawTemplates.length === 0) {
      return;
    }

    setTemplates((prev) => {
      // 1. Retrieve locally cached templates belonging strictly to this user
      const cachedTemplates: GoalTemplate[] = safeParse("gt_templates", []);

      // 2. Build map of all goals known locally (cached + in-memory prev)
      const goalMap = new Map<string, GoalTemplate>();

      // Seed with cached templates belonging strictly to this user (never leak guest defaults or other users' rows)
      (Array.isArray(cachedTemplates) ? cachedTemplates : []).forEach(t => {
        if (t && t.id && !deletedIds.has(t.id) && (!uid || t.user_id === uid)) {
          goalMap.set(t.id, t);
        }
      });

      // Overlay in-memory prev (which may have unpersisted or just-added templates)
      (Array.isArray(prev) ? prev : []).forEach(t => {
        if (t && t.id && !deletedIds.has(t.id) && (!uid || t.user_id === uid)) {
          goalMap.set(t.id, t);
        }
      });

      // 3. If rawTemplates has data from Supabase, overlay/merge each rawTemplate
      (Array.isArray(rawTemplates) ? rawTemplates : []).forEach((t) => {
        if (!t || !t.id || deletedIds.has(t.id)) return;
        const existing = goalMap.get(t.id);

        // Priority 1: Normalized items from goal_template_items table if populated
        const fromItemsTable = templateItems.filter((item) => item.template_id === t.id);
        let resolvedItems: GoalTemplateItem[] = [];

        if (fromItemsTable.length > 0) {
          resolvedItems = fromItemsTable;
        } else if (Array.isArray(t.items) && t.items.length > 0) {
          resolvedItems = t.items;
        } else if (existing && Array.isArray(existing.items) && existing.items.length > 0) {
          resolvedItems = existing.items;
        }

        // Merge item progress values so slider/checkbox values are never overwritten by stale DB values
        const mergedItems = (resolvedItems.length > 0 ? resolvedItems : (existing?.items || [])).map(item => {
          const localItem = existing?.items?.find(i => i.id === item.id);
          return {
            ...item,
            currentValue: (item.currentValue !== undefined && item.currentValue !== null)
              ? item.currentValue
              : (localItem?.currentValue ?? item.startValue ?? 0)
          };
        });

        goalMap.set(t.id, {
          ...existing,
          ...t,
          dueDate: t.dueDate || existing?.dueDate || "",
          description: t.description !== undefined ? t.description : (existing?.description || ""),
          items: mergedItems
        });
      });

      // 4. Return all goals from the map.
      // Order: rawTemplates first (if any), followed by any local/cached goals not yet in rawTemplates
      const result: GoalTemplate[] = [];
      const seen = new Set<string>();

      (Array.isArray(rawTemplates) ? rawTemplates : []).forEach(t => {
        if (t && t.id && !deletedIds.has(t.id)) {
          const item = goalMap.get(t.id);
          if (item) {
            result.push(item);
            seen.add(t.id);
          }
        }
      });

      goalMap.forEach((item, id) => {
        if (!seen.has(id) && !deletedIds.has(id)) {
          result.push(item);
        }
      });

      return result;
    });
  }, [rawTemplates, templateItems, isAuthenticated, isLoadingTemplates]);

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
      customFetch: async (userId: string) => {
        const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
        const { data, error } = await supabase
          .from("day_metadata")
          .select("*")
          .eq("user_id", userId)
          .gte("date", cutoffDateStr);
        if (error) throw error;
        return data || [];
      },
      shouldAcceptRow: (row: any) => {
        const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
        return !row.date || row.date >= cutoffDateStr;
      },
      mapRow: (m: any) => ({
        id: m.date,
        mood: m.mood || undefined,
        energy: m.energy || undefined
      })
    }
  );

  const [dailyMetadata, setDailyMetadata] = useState<Record<string, DayMetadata>>(() => {
    const raw = safeParse("gt_metadata", initialMetadata);
    const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
    const filtered: Record<string, DayMetadata> = {};
    Object.keys(raw || {}).forEach(k => {
      if (k >= cutoffDateStr) {
        filtered[k] = raw[k];
      }
    });
    return filtered;
  });

  useEffect(() => {
    const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
    if (!isAuthenticated) {
      const raw = safeParse("gt_metadata", initialMetadata);
      const filtered: Record<string, DayMetadata> = {};
      Object.keys(raw || {}).forEach(k => {
        if (k >= cutoffDateStr) {
          filtered[k] = raw[k];
        }
      });
      setDailyMetadata(filtered);
      return;
    }
    const metaRecord: Record<string, DayMetadata> = {};
    metadataList.forEach((m) => {
      if (m.id >= cutoffDateStr) {
        metaRecord[m.id] = {
          mood: m.mood,
          energy: m.energy
        };
      }
    });
    setDailyMetadata(metaRecord);
  }, [metadataList, isAuthenticated]);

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
    voiceEntry: false,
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
          voiceEntry: false,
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
  const [loadingTimedOut, setLoadingTimedOut] = useState(false);

  const rawIsLoadingData =
    isAuthenticated && (
      isLoadingBoards ||
      isLoadingColumns ||
      isLoadingTasks ||
      isLoadingGoals ||
      isLoadingStreakGoals ||
      isLoadingTemplates ||
      isLoadingTemplateItems ||
      isLoadingMetadata ||
      isLoadingPrefs ||
      isLoadingChecklists
    );

  useEffect(() => {
    if (!rawIsLoadingData) {
      setLoadingTimedOut(false);
      return;
    }
    const timer = setTimeout(() => {
      setLoadingTimedOut(true);
    }, 4000);
    return () => clearTimeout(timer);
  }, [rawIsLoadingData]);

  const isLoadingData = rawIsLoadingData && !loadingTimedOut;

  // Local storage synchronization for instant loading cache
  useEffect(() => {
    const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");
    const filteredGoals = goals.filter(g => !g.date || g.date >= cutoffDateStr);
    const filteredMetadata: Record<string, DayMetadata> = {};
    Object.keys(dailyMetadata || {}).forEach(k => {
      if (k >= cutoffDateStr) {
        filteredMetadata[k] = dailyMetadata[k];
      }
    });

    localStorage.setItem("gt_boards", JSON.stringify(boards));
    localStorage.setItem("gt_columns", JSON.stringify(columns));
    localStorage.setItem("gt_tasks", JSON.stringify(tasks));
    localStorage.setItem("gt_goals", JSON.stringify(filteredGoals));
    localStorage.setItem("gt_streak_goals", JSON.stringify(streakGoals));
    localStorage.setItem("gt_templates", JSON.stringify(templates));
    localStorage.setItem("gt_metadata", JSON.stringify(filteredMetadata));
    localStorage.setItem("gt_groq_api_key", JSON.stringify(groqApiKey));
    localStorage.setItem("gt_ai_features", JSON.stringify(aiFeaturesConfig));
    localStorage.setItem("gt_custom_config", JSON.stringify(customConfig));
    localStorage.setItem("gt_checklists", JSON.stringify(checklists));
  }, [boards, columns, tasks, goals, streakGoals, templates, dailyMetadata, groqApiKey, aiFeaturesConfig, customConfig, checklists]);
  
  const { theme: nextTheme, setTheme: setNextTheme } = useTheme();

  const theme = (nextTheme || "system") as "light" | "dark" | "system";
  const setTheme = useCallback((t: "light" | "dark" | "system") => {
    setNextTheme(t);
    const userId = getAuthUser()?.uid;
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
      const userId = getAuthUser()?.uid;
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
      const userId = getAuthUser()?.uid;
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

  const createBoard = useCallback((name: string, description: string, color: string) => {
    if (guardFriendView()) return { board: {} as any, columns: [] };
    const userId = getAuthUser()?.uid;
    const id = `b${Date.now()}`;
    const lastMod = getLocalDateString();
    const inviteCode = `inv_${Math.random().toString(36).substring(2, 12)}`;
    const ownerName = userProfile?.name || getAuthUser()?.displayName || "You";
    const ownerEmail = userProfile?.email || getAuthUser()?.email || "";
    const ownerAvatar = userProfile?.avatar || (ownerName ? ownerName.slice(0, 2).toUpperCase() : "ME");

    const publicShareCode = `view_${Math.random().toString(36).substring(2, 10)}`;

    const newBoard: Board = { 
      id, 
      name, 
      description, 
      color, 
      lastModified: lastMod,
      inviteCode,
      inviteRole: "editor",
      publicViewEnabled: false,
      publicShareCode,
      userId,
      ownerName,
      ownerEmail,
      ownerAvatar
    };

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
          invite_code: inviteCode,
          invite_role: "editor",
          public_view_enabled: false,
          public_share_code: publicShareCode,
          last_modified: lastMod,
          owner_name: ownerName,
          owner_email: ownerEmail,
          owner_avatar: ownerAvatar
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

    return {
      board: newBoard,
      columns: [
        { id: col1Id, title: "To Do", boardId: id },
        { id: col2Id, title: "In Progress", boardId: id },
        { id: col3Id, title: "Done", boardId: id },
      ],
      dbPromise
    };
  }, [boards, columns, isAuthenticated, guardFriendView]);

  const deleteBoard = useCallback((id: string) => {
    if (guardFriendView()) return;
    setBoards(prev => prev.filter(b => b.id !== id));
    setColumns(prev => prev.filter(c => c.boardId !== id));
    setTasks(prev => prev.filter(t => t.boardId !== id));

    const userId = getAuthUser()?.uid;
    if (userId && isAuthenticated) {
      supabase.from("boards")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .then(({ error }) => {
          if (error) console.error("Error deleting board from database:", error);
        });
    }
  }, [isAuthenticated, guardFriendView]);

  const updateBoard = useCallback((id: string, updates: Partial<Board>) => {
    if (guardFriendView()) return;
    setBoards(prev => prev.map(b => b.id === id ? { ...b, ...updates, lastModified: getLocalDateString() } : b));
    const userId = getAuthUser()?.uid;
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
  }, [isAuthenticated, guardFriendView]);

  const createTask = useCallback((boardId: string, columnId: string, title: string, initialDetails?: Partial<Task>): Task => {
    if (guardFriendView()) return {} as Task;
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

    const userId = getAuthUser()?.uid;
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

    return newTask;
  }, [isAuthenticated, guardFriendView]);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    if (guardFriendView()) return;
    setTasks(prev => prev.map(t => {
      if (t.id === id) {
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
  }, [isAuthenticated, guardFriendView]);

  const deleteTask = useCallback((id: string) => {
    if (guardFriendView()) return;
    setTasks(prev => {
      const task = prev.find(t => t.id === id);
      if (task) {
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
  }, [isAuthenticated, guardFriendView]);

  const moveTask = useCallback((taskId: string, toColumnId: string) => {
    if (guardFriendView()) return;
    setTasks(prev => {
      const task = prev.find(t => t.id === taskId);
      const toCol = columns.find(c => c.id === toColumnId);
      if (task && toCol) {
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
  }, [columns, isAuthenticated, guardFriendView]);

  const addColumn = useCallback((boardId: string, title: string) => {
    if (guardFriendView()) return;
    const id = `c${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const newCol = { id, title, boardId };
    setColumns(prev => [...prev, newCol]);
    const userId = getAuthUser()?.uid;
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
  }, [isAuthenticated, guardFriendView]);

  const updateColumn = useCallback((id: string, title: string) => {
    if (guardFriendView()) return;
    setColumns(prev => prev.map(c => c.id === id ? { ...c, title } : c));
    if (isAuthenticated) {
      supabase.from("columns")
        .update({ title })
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error updating database column:", error);
        });
    }
  }, [isAuthenticated, guardFriendView]);

  const deleteColumn = useCallback((id: string) => {
    if (guardFriendView()) return;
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
  }, [isAuthenticated, guardFriendView]);

  // Goal Tracker Methods
  // Offline-first queue: flush pending writes automatically when back online
  useEffect(() => {
    if (!isAuthenticated) return;
    const runFlush = async () => {
      const count = await flushOfflineQueue();
      if (count > 0) {
        toast.success(`Synced ${count} offline ${count === 1 ? "change" : "changes"}`);
      }
    };
    runFlush();
    window.addEventListener("online", runFlush);
    return () => window.removeEventListener("online", runFlush);
  }, [isAuthenticated]);

  const addGoal = useCallback((goal: Omit<Goal, "id">) => {
    if (guardFriendView()) return;
    const userId = getAuthUser()?.uid;
    const newId = `g${Date.now()}_${Math.random().toString(36).substr(2,9)}`;
    const newGoal: Goal = { 
      id: newId, 
      ...goal,
      currentValue: goal.currentValue ?? goal.startValue
    };

    setGoals(prev => [newGoal, ...prev]);

    if (userId && isAuthenticated) {
      const payload = {
        id: newId,
        user_id: userId,
        title: goal.title,
        category: goal.category,
        priority: goal.priority,
        completed: goal.completed,
        date: goal.date,
        notes: goal.notes,
        streak_id: goal.streakId,
        status: goal.status,
        start_value: goal.startValue ?? null,
        target_value: goal.targetValue ?? null,
        current_value: goal.currentValue ?? goal.startValue ?? null,
        unit: goal.unit || "",
        precision: goal.precision ?? 1
      };
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineOp({ table: "goals", action: "insert", payload });
        return;
      }
      supabase.from("goals").insert(payload).then(({ error }) => {
        if (error) {
          console.error("Error saving goal in database:", error);
          enqueueOfflineOp({ table: "goals", action: "insert", payload });
        }
      });
    }
  }, [isAuthenticated, guardFriendView]);

  const updateGoal = useCallback((id: string, updates: Partial<Goal>) => {
    if (guardFriendView()) return;
    setGoals(prev => prev.map(g => {
      if (g.id === id) {
        if (isAuthenticated) {
          const payload = {
            title: updates.title,
            category: updates.category,
            priority: updates.priority,
            completed: updates.completed,
            date: updates.date,
            notes: updates.notes,
            streak_id: updates.streakId,
            status: updates.status,
            start_value: updates.startValue !== undefined ? updates.startValue : g.startValue,
            target_value: updates.targetValue !== undefined ? updates.targetValue : g.targetValue,
            current_value: updates.currentValue !== undefined ? updates.currentValue : g.currentValue,
            unit: updates.unit !== undefined ? updates.unit : g.unit,
            precision: updates.precision !== undefined ? updates.precision : g.precision
          };
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
          } else {
            supabase.from("goals").update(payload).eq("id", id).then(({ error }) => {
              if (error) {
                console.error("Error updating goal in database:", error);
                enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
              }
            });
          }
        }

        return { ...g, ...updates };
      }
      return g;
    }));
  }, [isAuthenticated, guardFriendView]);

  const updateGoalProgress = useCallback((id: string, currentValue: number) => {
    if (guardFriendView()) return;
    setGoals(prev => prev.map(g => {
      if (g.id !== id) return g;
      const isTargetReached = g.targetValue !== undefined && currentValue >= g.targetValue;
      const nextCompleted = isTargetReached;
      const nextStatus = isTargetReached ? "done" : (g.status === "done" ? "todo" : g.status);
      const updates = {
        currentValue,
        completed: nextCompleted,
        status: nextStatus
      };

      if (isAuthenticated) {
        const payload = {
          current_value: currentValue,
          completed: updates.completed,
          status: updates.status
        };
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
        } else {
          supabase
            .from("goals")
            .update(payload)
            .eq("id", id)
            .then(({ error }) => {
              if (error) {
                console.error("Error updating goal progress in database:", error);
                enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
              }
            });
        }
      }

      return { ...g, ...updates };
    }));
  }, [isAuthenticated, guardFriendView]);

  const deleteGoal = useCallback((id: string) => {
    if (guardFriendView()) return;
    setGoals(prev => {
      const g = prev.find(x => x.id === id);
      if (g) {
        if (isAuthenticated) {
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            enqueueOfflineOp({ table: "goals", action: "delete", match: { id } });
          } else {
            supabase.from("goals").delete().eq("id", id).then(({ error }) => {
              if (error) {
                console.error("Error deleting goal from database:", error);
                enqueueOfflineOp({ table: "goals", action: "delete", match: { id } });
              }
            });
          }
        }
      }
      return prev.filter(x => x.id !== id);
    });
  }, [isAuthenticated, guardFriendView]);

  const toggleGoal = useCallback((id: string) => {
    if (guardFriendView()) return;
    setGoals(prev => prev.map(g => {
      if (g.id === id) {
        const nextCompleted = !g.completed;

        if (isAuthenticated) {
          const payload = {
            completed: nextCompleted,
            status: nextCompleted ? "done" : "todo"
          };
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
          } else {
            supabase.from("goals").update(payload).eq("id", id).then(({ error }) => {
              if (error) {
                console.error("Error toggling database goal completed:", error);
                enqueueOfflineOp({ table: "goals", action: "update", payload, match: { id } });
              }
            });
          }
        }

        return { ...g, completed: nextCompleted, status: nextCompleted ? "done" : "todo" };
      }
      return g;
    }));
  }, [isAuthenticated, guardFriendView]);

  const carryForwardGoal = useCallback((id: string) => {
    if (guardFriendView()) return;
    const userId = getAuthUser()?.uid;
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

        return updated;
      }
      return prev;
    });
  }, [isAuthenticated, guardFriendView]);

  const addTemplate = useCallback((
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
  ) => {
    const userId = uid || getAuthUser()?.uid;
    const templateId = `gt${Date.now()}`;
    const shareCode = `tpl_${Math.random().toString(36).substring(2, 10)}`;
    const newItems: GoalTemplateItem[] = items.map((item, index) => ({
      id: `gti${Date.now()}-${index}`,
      template_id: templateId,
      title: item.title,
      category: item.category,
      priority: item.priority,
      notes: item.notes,
      startValue: item.startValue,
      targetValue: item.targetValue,
      currentValue: item.currentValue ?? item.startValue,
      unit: item.unit || "",
      precision: item.precision ?? 1
    }));

    const newTemplate: GoalTemplate = {
      id: templateId,
      user_id: userId,
      name,
      description,
      dueDate: dueDate || "",
      shareCode,
      items: newItems
    };

    // Remove templateId from deleted list if present
    const currentDeleted: string[] = safeParse("gt_deleted_templates", []);
    if (currentDeleted.includes(templateId)) {
      localStorage.setItem("gt_deleted_templates", JSON.stringify(currentDeleted.filter(id => id !== templateId)));
    }

    setTemplates(prev => [newTemplate, ...prev.filter(t => t.id !== templateId)]);
    setRawTemplates(prev => [newTemplate, ...prev.filter(t => t.id !== templateId)]);

    // Immediately persist to localStorage
    const currentCached = safeParse("gt_templates", initialTemplates);
    localStorage.setItem("gt_templates", JSON.stringify([newTemplate, ...currentCached.filter((x: any) => x.id !== templateId)]));

    if (userId && isAuthenticated) {
      (async () => {
        try {
          let inserted = false;
          // Tier 1: Full payload with items JSONB and due_date
          const { error: err1 } = await supabase.from("goal_templates").insert({
            id: templateId,
            user_id: userId,
            name,
            description,
            due_date: dueDate || "",
            share_code: shareCode,
            items: newItems
          });

          if (!err1) {
            inserted = true;
          } else {
            console.warn("Retrying goal_templates insert without items jsonb:", err1);
            // Tier 2: Without items jsonb
            const { error: err2 } = await supabase.from("goal_templates").insert({
              id: templateId,
              user_id: userId,
              name,
              description,
              due_date: dueDate || "",
              share_code: shareCode
            });
            if (!err2) {
              inserted = true;
            } else {
              console.warn("Retrying goal_templates insert with base fields:", err2);
              // Tier 3: Base fields only
              const { error: err3 } = await supabase.from("goal_templates").insert({
                id: templateId,
                user_id: userId,
                name,
                description
              });
              if (!err3) inserted = true;
              else console.error("Error inserting template into database:", err3);
            }
          }

          if (inserted) {
            const dbItems = newItems.map(item => ({
              id: item.id,
              template_id: item.template_id,
              title: item.title,
              category: item.category,
              priority: item.priority,
              notes: item.notes,
              start_value: item.startValue ?? null,
              target_value: item.targetValue ?? null,
              current_value: item.currentValue ?? item.startValue ?? null,
              unit: item.unit || "",
              precision: item.precision ?? 1
            }));

            const { error: itemsError } = await supabase.from("goal_template_items").insert(dbItems);
            if (itemsError) {
              console.warn("Note: goal_template_items table insert with metrics failed, retrying base:", itemsError);
              const baseItems = newItems.map(item => ({
                id: item.id,
                template_id: item.template_id,
                title: item.title,
                category: item.category,
                priority: item.priority,
                notes: item.notes
              }));
              await supabase.from("goal_template_items").insert(baseItems);
            }
          }
        } catch (e) {
          console.error("Failed to sync new template to Supabase:", e);
        }
      })();
    }
  }, [uid, isAuthenticated, setRawTemplates]);

  const updateTemplate = useCallback((
    id: string,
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
  ) => {
    const userId = uid || getAuthUser()?.uid;
    const newItems: GoalTemplateItem[] = items.map((item, index) => ({
      id: (item as any).id || `gti${Date.now()}-${index}`,
      template_id: id,
      title: item.title,
      category: item.category,
      priority: item.priority,
      notes: item.notes,
      startValue: item.startValue,
      targetValue: item.targetValue,
      currentValue: item.currentValue ?? item.startValue,
      unit: item.unit || "",
      precision: item.precision ?? 1
    }));

    const updateFn = (t: GoalTemplate) => t.id === id ? { 
      ...t, 
      name, 
      description, 
      dueDate: dueDate !== undefined ? dueDate : t.dueDate,
      items: newItems 
    } : t;

    setTemplates(prev => prev.map(updateFn));
    setRawTemplates(prev => prev.map(updateFn));

    const currentCached = safeParse("gt_templates", initialTemplates);
    localStorage.setItem("gt_templates", JSON.stringify(currentCached.map(updateFn)));

    if (userId && isAuthenticated) {
      (async () => {
        try {
          const updatePayload: any = { name, description, items: newItems };
          if (dueDate !== undefined) updatePayload.due_date = dueDate;

          const { error: err1 } = await supabase.from("goal_templates").update(updatePayload).eq("id", id);
          if (err1) {
            console.warn("Retrying goal_templates update without items jsonb:", err1);
            const fallbackPayload: any = { name, description };
            if (dueDate !== undefined) fallbackPayload.due_date = dueDate;
            await supabase.from("goal_templates").update(fallbackPayload).eq("id", id);
          }

          const { error: deleteError } = await supabase.from("goal_template_items").delete().eq("template_id", id);
          if (!deleteError) {
            const dbItems = newItems.map(item => ({
              id: item.id,
              template_id: item.template_id,
              title: item.title,
              category: item.category,
              priority: item.priority,
              notes: item.notes,
              start_value: item.startValue ?? null,
              target_value: item.targetValue ?? null,
              current_value: item.currentValue ?? item.startValue ?? null,
              unit: item.unit || "",
              precision: item.precision ?? 1
            }));

            const { error: insertError } = await supabase.from("goal_template_items").insert(dbItems);
            if (insertError) {
              console.warn("Error inserting updated template items with metrics, retrying base:", insertError);
              const baseItems = newItems.map(item => ({
                id: item.id,
                template_id: item.template_id,
                title: item.title,
                category: item.category,
                priority: item.priority,
                notes: item.notes
              }));
              await supabase.from("goal_template_items").insert(baseItems);
            }
          }
        } catch (e) {
          console.error("Failed to sync updated template to Supabase:", e);
        }
      })();
    }
  }, [uid, isAuthenticated, setRawTemplates]);

  const updateTemplateItemProgress = useCallback((templateId: string, itemId: string, currentValue: number) => {
    let updatedItems: GoalTemplateItem[] = [];
    const updateFn = (t: GoalTemplate) => {
      if (t.id !== templateId) return t;
      const nextItems = (t.items || []).map(item => {
        if (item.id !== itemId) return item;
        return { ...item, currentValue };
      });
      updatedItems = nextItems;
      return {
        ...t,
        items: nextItems
      };
    };

    setTemplates(prev => prev.map(updateFn));
    setRawTemplates(prev => prev.map(updateFn));

    const currentCached = safeParse("gt_templates", initialTemplates);
    localStorage.setItem("gt_templates", JSON.stringify(currentCached.map(updateFn)));

    if (isAuthenticated) {
      if (updatedItems.length > 0) {
        supabase
          .from("goal_templates")
          .update({ items: updatedItems })
          .eq("id", templateId)
          .then(({ error }) => {
            if (error) console.warn("Error updating items jsonb on goal_templates:", error);
          });
      }

      supabase
        .from("goal_template_items")
        .update({ current_value: currentValue })
        .eq("id", itemId)
        .then(({ error }) => {
          if (error) console.warn("Error updating template item progress:", error);
        });
    }
  }, [isAuthenticated, setRawTemplates]);

  const deleteTemplate = useCallback((id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id));
    setRawTemplates(prev => prev.filter(t => t.id !== id));

    const currentCached = safeParse("gt_templates", initialTemplates);
    localStorage.setItem("gt_templates", JSON.stringify(currentCached.filter((t: any) => t.id !== id)));

    // Track deleted IDs in localStorage so stale server fetch never revives it
    const deletedList: string[] = safeParse("gt_deleted_templates", []);
    if (!deletedList.includes(id)) {
      localStorage.setItem("gt_deleted_templates", JSON.stringify([...deletedList, id]));
    }

    if (isAuthenticated) {
      supabase.from("goal_templates")
        .delete()
        .eq("id", id)
        .then(({ error }) => {
          if (error) console.error("Error deleting database template:", error);
        });
    }
  }, [isAuthenticated, setRawTemplates]);

  // --- Team Collaboration & Board Members ---
  const [boardMembers, setBoardMembers] = useState<Record<string, BoardMember[]>>({});

  const fetchBoardMembers = useCallback(async (boardId: string): Promise<BoardMember[]> => {
    try {
      const { data, error } = await supabase
        .from("board_members")
        .select(`
          id,
          board_id,
          user_id,
          email,
          role,
          status,
          invited_by,
          created_at,
          profiles:user_id (name, email, avatar, avatar_url)
        `)
        .eq("board_id", boardId);

      if (error) throw error;

      const members: BoardMember[] = (data || []).map((m: any) => ({
        id: m.id,
        boardId: m.board_id,
        userId: m.user_id,
        email: m.email || m.profiles?.email,
        role: m.role || "editor",
        status: m.status || "accepted",
        invitedBy: m.invited_by,
        name: m.profiles?.name || m.email || "Collaborator",
        avatar: m.profiles?.avatar || (m.profiles?.name ? m.profiles.name.substring(0, 2).toUpperCase() : "U"),
        avatarUrl: m.profiles?.avatar_url || "",
        createdAt: m.created_at
      }));

      setBoardMembers(prev => ({ ...prev, [boardId]: members }));

      // Also ensure board owner name and email are fetched and cached
      try {
        const { data: boardData } = await supabase
          .from("boards")
          .select("user_id, owner_name, owner_email, owner_avatar")
          .eq("id", boardId)
          .maybeSingle();

        if (boardData?.user_id) {
          let name = boardData.owner_name;
          let email = boardData.owner_email;
          let avatar = boardData.owner_avatar;
          
          if (!name) {
            const { data: ownerProf } = await supabase
              .from("profiles")
              .select("name, email, avatar")
              .eq("id", boardData.user_id)
              .maybeSingle();
            if (ownerProf) {
              name = ownerProf.name;
              email = ownerProf.email;
              avatar = ownerProf.avatar || (ownerProf.name ? ownerProf.name.slice(0, 2).toUpperCase() : "OW");
            }
          }

          if (name) {
            setBoards(prev => prev.map(b => b.id === boardId ? {
              ...b,
              ownerName: name,
              ownerEmail: email,
              ownerAvatar: avatar || b.ownerAvatar
            } : b));
          }
        }
      } catch (ownerErr) {
        console.error("Error fetching board owner details:", ownerErr);
      }

      return members;
    } catch (err) {
      console.error("Failed to fetch board members:", err);
      return [];
    }
  }, []);

  const inviteMemberToBoard = useCallback(async (boardId: string, email: string, role: 'editor' | 'viewer' = 'editor') => {
    const currentUserId = getAuthUser()?.uid;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    try {
      // Find matching profile by email if registered
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, name, email, avatar, avatar_url")
        .eq("email", cleanEmail)
        .maybeSingle();

      const newMemberRecord = {
        board_id: boardId,
        user_id: profile?.id || null,
        email: cleanEmail,
        role,
        status: "accepted",
        invited_by: currentUserId
      };

      const { error } = await supabase
        .from("board_members")
        .upsert(newMemberRecord, { onConflict: "board_id,user_id" });

      if (error) throw error;

      toast.success(`Invited ${cleanEmail} as ${role}!`);
      await fetchBoardMembers(boardId);
    } catch (err: any) {
      console.error("Error inviting member:", err);
      toast.error("Failed to invite member: " + (err.message || err));
    }
  }, [fetchBoardMembers]);

  const removeMemberFromBoard = useCallback(async (boardId: string, memberId: string) => {
    try {
      const { error } = await supabase
        .from("board_members")
        .delete()
        .eq("id", memberId);

      if (error) throw error;

      setBoardMembers(prev => ({
        ...prev,
        [boardId]: (prev[boardId] || []).filter(m => m.id !== memberId)
      }));
      toast.success("Collaborator removed");
    } catch (err: any) {
      toast.error("Failed to remove member: " + (err.message || err));
    }
  }, []);

  const getBoardInviteLink = useCallback((boardId: string) => {
    const board = boards.find(b => b.id === boardId);
    const code = board?.inviteCode || `inv_${boardId}`;
    return `${window.location.origin}/join/${code}`;
  }, [boards]);

  const updateBoardInviteRole = useCallback(async (boardId: string, role: 'editor' | 'viewer') => {
    setBoards(prev => prev.map(b => b.id === boardId ? { ...b, inviteRole: role } : b));
    if (isAuthenticated) {
      await supabase.from("boards").update({ invite_role: role }).eq("id", boardId);
    }
    toast.success(`Default invite role changed to ${role}`);
  }, [isAuthenticated]);

  const joinBoardByInviteCode = useCallback(async (inviteCode: string) => {
    const currentUserId = getAuthUser()?.uid;
    const currentUserEmail = getAuthUser()?.email;

    if (!currentUserId) {
      return { success: false, error: "Please log in to join this board" };
    }

    try {
      // 1. Try secure RPC function first
      const { data: rpcRes, error: rpcErr } = await supabase.rpc("join_board_by_invite", {
        invite_code_param: inviteCode,
        member_user_id: currentUserId,
        member_email: currentUserEmail || ""
      });

      if (!rpcErr && rpcRes) {
        if (rpcRes.success) {
          toast.success(`Joined board successfully!`);
          return { success: true, boardId: rpcRes.board_id };
        } else {
          return { success: false, error: rpcRes.error || "Failed to join board" };
        }
      }

      // Fallback
      const { data: board, error: boardError } = await supabase
        .from("boards")
        .select("id, name, user_id, invite_role")
        .eq("invite_code", inviteCode)
        .maybeSingle();

      if (boardError || !board) {
        return { success: false, error: "Invalid or expired invite link" };
      }

      if (board.user_id === currentUserId) {
        return { success: true, boardId: board.id };
      }

      const role = board.invite_role || "editor";

      const { error: joinError } = await supabase
        .from("board_members")
        .upsert({
          board_id: board.id,
          user_id: currentUserId,
          email: currentUserEmail || "",
          role: role,
          status: "accepted",
          invited_by: board.user_id
        }, { onConflict: "board_id,user_id" });

      if (joinError) throw joinError;

      toast.success(`Joined "${board.name}" as ${role}!`);
      return { success: true, boardId: board.id };
    } catch (err: any) {
      console.error("Join board error:", err);
      return { success: false, error: err.message || "Failed to join board" };
    }
  }, []);

  const getBoardRole = useCallback((boardId: string): 'owner' | 'editor' | 'viewer' => {
    const currentUserId = getAuthUser()?.uid;
    if (!currentUserId) return 'owner'; // In guest mode, full access

    const board = boards.find(b => b.id === boardId);
    if (!board) return 'editor';

    if (board.userId === currentUserId || !board.userId) return 'owner';

    const members = boardMembers[boardId] || [];
    const currentMember = members.find(m => m.userId === currentUserId);
    if (currentMember) return currentMember.role;

    return 'editor';
  }, [boards, boardMembers]);

  const getBoardPublicShareLink = useCallback((boardId: string) => {
    const board = boards.find(b => b.id === boardId);
    const code = board?.publicShareCode || `view_${boardId}`;
    return `${window.location.origin}/board/view/${code}`;
  }, [boards]);

  const toggleBoardPublicView = useCallback(async (boardId: string, enabled: boolean) => {
    const board = boards.find(b => b.id === boardId);
    if (!board) return { success: false };

    const shareCode = board.publicShareCode || `view_${Math.random().toString(36).substring(2, 10)}`;

    setBoards(prev => prev.map(b => b.id === boardId ? {
      ...b,
      publicViewEnabled: enabled,
      publicShareCode: shareCode
    } : b));

    if (isAuthenticated) {
      const { error } = await supabase
        .from("boards")
        .update({
          public_view_enabled: enabled,
          public_share_code: shareCode
        })
        .eq("id", boardId);

      if (error) {
        console.error("Error updating board public view:", error);
        toast.error("Failed to update public view settings");
        return { success: false };
      }
    }

    const shareLink = `${window.location.origin}/board/view/${shareCode}`;
    if (enabled) {
      toast.success("Read-only public sharing enabled! Anyone with link can view without collaboration.");
    } else {
      toast.info("Read-only public sharing disabled. Board is now private.");
    }

    return { success: true, shareLink };
  }, [boards, isAuthenticated]);

  const getPublicBoardView = useCallback(async (shareCode: string): Promise<{ board: Board; columns: Column[]; tasks: Task[] } | null> => {
    try {
      // 1. Try secure RPC first
      const { data: rpcData, error: rpcErr } = await supabase.rpc("get_public_board_view", {
        share_code_param: shareCode
      });

      if (!rpcErr && rpcData) {
        const b = rpcData.board;
        return {
          board: {
            id: b.id,
            name: b.name,
            description: b.description || "",
            color: b.color || "#6366f1",
            lastModified: b.created_at || new Date().toISOString(),
            ownerName: b.ownerName,
            ownerAvatar: b.ownerAvatar,
            publicViewEnabled: b.publicViewEnabled,
            publicShareCode: shareCode
          },
          columns: (rpcData.columns || []).map((c: any) => ({
            id: c.id,
            title: c.title,
            boardId: c.board_id
          })),
          tasks: (rpcData.tasks || []).map((t: any) => ({
            id: t.id,
            boardId: t.board_id,
            columnId: t.column_id,
            title: t.title,
            description: t.description || "",
            priority: t.priority || "medium",
            dueDate: t.due_date || "",
            assignees: t.assignees || [],
            labels: t.labels || [],
            subtasks: t.subtasks || [],
            comments: t.comments || 0,
            attachments: t.attachments || 0,
            createdAt: t.created_at || new Date().toISOString()
          }))
        };
      }

      // 2. Fallback: check if board is already in local state
      const localBoard = boards.find(b => b.publicShareCode === shareCode || b.id === shareCode);
      if (localBoard) {
        const bCols = columns.filter(c => c.boardId === localBoard.id);
        const bTasks = tasks.filter(t => t.boardId === localBoard.id);
        return {
          board: localBoard,
          columns: bCols,
          tasks: bTasks
        };
      }

      // 3. Direct Supabase query fallback
      const { data: bData, error: bErr } = await supabase
        .from("boards")
        .select("*")
        .eq("public_share_code", shareCode)
        .eq("public_view_enabled", true)
        .maybeSingle();

      if (bErr || !bData) return null;

      const { data: cData } = await supabase.from("columns").select("*").eq("board_id", bData.id);
      const { data: tData } = await supabase.from("tasks").select("*").eq("board_id", bData.id);

      return {
        board: {
          id: bData.id,
          name: bData.name,
          description: bData.description || "",
          color: bData.color || "#6366f1",
          lastModified: bData.last_modified,
          ownerName: bData.owner_name,
          ownerAvatar: bData.owner_avatar,
          publicViewEnabled: true,
          publicShareCode: shareCode
        },
        columns: (cData || []).map((c: any) => ({
          id: c.id,
          title: c.title,
          boardId: c.board_id
        })),
        tasks: (tData || []).map((t: any) => ({
          id: t.id,
          boardId: t.board_id,
          columnId: t.column_id,
          title: t.title,
          description: t.description || "",
          priority: t.priority || "medium",
          dueDate: t.due_date || "",
          assignees: t.assignees || [],
          labels: t.labels || [],
          subtasks: t.subtasks || [],
          comments: t.comments || 0,
          attachments: t.attachments || 0,
          createdAt: t.created_at
        }))
      };
    } catch (e) {
      console.error("Failed to load public board view:", e);
      return null;
    }
  }, [boards, columns, tasks]);



  const refreshDashboardShares = useCallback(async () => {
    const currentUid = uid || getAuthUser()?.uid || localStorage.getItem("hactiq_auth_uid");
    const currentEmail = (userProfile?.email || getAuthUser()?.email || localStorage.getItem("hactiq_auth_email") || "").toLowerCase().trim();

    // 1. Fetch shares created by me (who can view my dashboard)
    if (currentUid && (isAuthenticated || !!localStorage.getItem("hactiq_auth_uid"))) {
      try {
        const { data: myShares, error: myErr } = await supabase
          .from("dashboard_shares")
          .select("*")
          .eq("owner_id", currentUid);

        if (!myErr && myShares) {
          const mapped: DashboardShare[] = myShares.map((d: any) => ({
            id: d.id,
            ownerId: d.owner_id,
            ownerEmail: d.owner_email,
            ownerName: d.owner_name,
            ownerAvatar: d.owner_avatar,
            sharedWithEmail: d.shared_with_email,
            createdAt: d.created_at
          }));

          // Recover/sync any shares previously cached locally that may not have reached the DB due to past errors
          const locallyCached = safeParse<DashboardShare[]>("gt_my_dashboard_shares", []);
          const unpersisted = locallyCached.filter(
            loc => (loc.ownerId === currentUid || loc.ownerId === "local-user") &&
              !mapped.some(m => m.id === loc.id || m.sharedWithEmail.toLowerCase() === loc.sharedWithEmail.toLowerCase())
          );

          if (unpersisted.length > 0) {
            console.log(`[DashboardShare] Syncing ${unpersisted.length} unpersisted shares to database...`);
            for (const share of unpersisted) {
              await supabase.from("dashboard_shares").upsert({
                id: share.id,
                owner_id: currentUid,
                owner_email: share.ownerEmail,
                owner_name: share.ownerName,
                owner_avatar: share.ownerAvatar || "",
                shared_with_email: share.sharedWithEmail,
                created_at: share.createdAt
              }, { onConflict: "id" });
            }
            mapped.push(...unpersisted.map(s => ({ ...s, ownerId: currentUid })));
          }

          setMySharedDashboards(mapped);
          localStorage.setItem("gt_my_dashboard_shares", JSON.stringify(mapped));
        } else if (myErr) {
          console.warn("Notice: could not query my dashboard_shares:", myErr);
        }
      } catch (err) {
        console.warn("Notice: could not query my dashboard_shares:", err);
      }
    }

    // 2. Fetch dashboards shared with me
    if (currentEmail && (isAuthenticated || !!localStorage.getItem("hactiq_auth_uid"))) {
      try {
        const { data: sharedToMe, error: toMeErr } = await supabase
          .from("dashboard_shares")
          .select("*")
          .ilike("shared_with_email", currentEmail);

        if (!toMeErr && sharedToMe) {
          const mappedToMe: DashboardShare[] = sharedToMe.map((d: any) => ({
            id: d.id,
            ownerId: d.owner_id,
            ownerEmail: d.owner_email,
            ownerName: d.owner_name,
            ownerAvatar: d.owner_avatar,
            sharedWithEmail: d.shared_with_email,
            createdAt: d.created_at
          }));
          setSharedWithMeDashboards(mappedToMe);
          localStorage.setItem("gt_shared_with_me_dashboards", JSON.stringify(mappedToMe));
        } else if (toMeErr) {
          console.warn("Notice: could not query shared_with_me:", toMeErr);
        }
      } catch (err) {
        console.warn("Notice: could not query shared_with_me:", err);
      }
    }
  }, [uid, isAuthenticated, userProfile?.email]);

  // Realtime updates for dashboard_shares
  useEffect(() => {
    refreshDashboardShares();

    const activeUid = uid || localStorage.getItem("hactiq_auth_uid");
    if (!activeUid) return;

    const channel = supabase
      .channel("rt-dashboard-shares")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "dashboard_shares"
        },
        () => {
          refreshDashboardShares();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [uid, isAuthenticated, refreshDashboardShares]);

  const shareDashboardWithEmail = useCallback(async (email: string): Promise<{ success: boolean; message: string }> => {
    const trimmedEmail = email.trim().toLowerCase();
    const currentEmail = (userProfile?.email || getAuthUser()?.email || localStorage.getItem("hactiq_auth_email") || "").toLowerCase().trim();
    const currentUid = uid || getAuthUser()?.uid || localStorage.getItem("hactiq_auth_uid");
    const currentName = userProfile?.name || getAuthUser()?.displayName || "Hactiq User";
    const currentAvatar = userProfile?.avatar || (currentName ? currentName.substring(0, 2).toUpperCase() : "U");

    if (!trimmedEmail) {
      return { success: false, message: "Please enter a valid email address." };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return { success: false, message: "Invalid email format. Please enter a valid Gmail / email address." };
    }

    if (currentEmail && trimmedEmail === currentEmail) {
      return { success: false, message: "You cannot share your dashboard with your own email address." };
    }

    if (mySharedDashboards.some(s => s.sharedWithEmail.toLowerCase() === trimmedEmail)) {
      return { success: false, message: `Access has already been granted to ${trimmedEmail}.` };
    }

    const newShare: DashboardShare = {
      id: `dsh_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      ownerId: currentUid || "local-user",
      ownerEmail: currentEmail || "user@gmail.com",
      ownerName: currentName,
      ownerAvatar: currentAvatar,
      ownerAvatarUrl: userProfile?.avatarUrl || "",
      sharedWithEmail: trimmedEmail,
      createdAt: new Date().toISOString()
    };

    setMySharedDashboards(prev => [newShare, ...prev]);
    const currentCached = safeParse<DashboardShare[]>("gt_my_dashboard_shares", []);
    localStorage.setItem("gt_my_dashboard_shares", JSON.stringify([newShare, ...currentCached.filter(s => s.id !== newShare.id)]));

    if (currentUid && (isAuthenticated || !!localStorage.getItem("hactiq_auth_uid"))) {
      try {
        const { error } = await supabase.from("dashboard_shares").upsert({
          id: newShare.id,
          owner_id: currentUid,
          owner_email: newShare.ownerEmail,
          owner_name: newShare.ownerName,
          owner_avatar: newShare.ownerAvatar || "",
          shared_with_email: newShare.sharedWithEmail,
          created_at: newShare.createdAt
        }, { onConflict: "id" });
        if (error) {
          console.warn("Notice: could not save share to Supabase dashboard_shares table:", error);
          return { success: false, message: `Access saved locally, but database sync failed: ${error.message}` };
        }
      } catch (err: any) {
        console.warn("Failed to insert into dashboard_shares table:", err);
        return { success: false, message: `Failed to grant access: ${err?.message || err}` };
      }
    }

    return { success: true, message: `Access granted! ${trimmedEmail} can now view your dashboard.` };
  }, [uid, isAuthenticated, userProfile, mySharedDashboards]);

  const revokeDashboardShare = useCallback(async (shareId: string): Promise<void> => {
    setMySharedDashboards(prev => prev.filter(s => s.id !== shareId));
    const currentCached = safeParse<DashboardShare[]>("gt_my_dashboard_shares", []);
    localStorage.setItem("gt_my_dashboard_shares", JSON.stringify(currentCached.filter(s => s.id !== shareId)));

    if (isAuthenticated || !!localStorage.getItem("hactiq_auth_uid")) {
      try {
        await supabase.from("dashboard_shares").delete().eq("id", shareId);
      } catch (err) {
        console.warn("Error deleting share from Supabase:", err);
      }
    }
  }, [isAuthenticated]);

  const switchToFriendDashboard = useCallback(async (share: DashboardShare) => {
    setIsLoadingFriendDashboard(true);
    setViewingFriendDashboard(share);
    try {
      localStorage.setItem("gt_viewing_friend_dashboard", JSON.stringify(share));
    } catch {}

    try {
      // 1. Try single-bundle RPC for maximum performance and atomicity
      try {
        const { data: bundleData, error: rpcErr } = await supabase.rpc("get_friend_dashboard_bundle", {
          owner_id_param: share.ownerId,
          viewer_email_param: share.sharedWithEmail
        });

        if (!rpcErr && bundleData && bundleData.success) {
          const bundlePayload: FriendDashboardData = {
            ownerProfile: bundleData.ownerProfile || {
              name: share.ownerName,
              email: share.ownerEmail,
              avatar: share.ownerAvatar || share.ownerName.slice(0, 2).toUpperCase(),
              bio: "Hactiq User",
              avatarUrl: ""
            },
            boards: bundleData.boards || [],
            columns: (bundleData.columns || []).map((c: any) => ({
              id: c.id,
              boardId: c.boardId || c.board_id,
              title: c.title
            })),
            tasks: (bundleData.tasks || []).map((t: any) => ({
              id: t.id,
              boardId: t.boardId || t.board_id,
              columnId: t.columnId || t.column_id,
              title: t.title,
              description: t.description || "",
              priority: t.priority || "medium",
              dueDate: t.dueDate || t.due_date || "",
              assignees: t.assignees || [],
              labels: t.labels || [],
              subtasks: t.subtasks || [],
              comments: typeof t.comments === "number" ? t.comments : (Array.isArray(t.comments) ? t.comments.length : 0),
              attachments: typeof t.attachments === "number" ? t.attachments : (Array.isArray(t.attachments) ? t.attachments.length : 0),
              completed: t.completed || false
            })),
            goals: bundleData.goals || [],
            streakGoals: bundleData.streakGoals || [],
            checklists: bundleData.checklists || [],
            dailyMetadata: bundleData.dailyMetadata || {}
          };
          setFriendDashboardData(bundlePayload);
          try {
            localStorage.setItem("gt_friend_dashboard_data", JSON.stringify(bundlePayload));
          } catch {}
          return;
        }
      } catch (rpcEx) {
        console.warn("RPC bundle fetch notice, falling back to direct queries:", rpcEx);
      }

      // 2. Fallback: Direct table queries
      let friendProfile: UserProfile = {
        name: share.ownerName,
        email: share.ownerEmail,
        avatar: share.ownerAvatar || share.ownerName.slice(0, 2).toUpperCase(),
        bio: "Hactiq User",
        avatarUrl: ""
      };

      try {
        const { data: pData } = await supabase.from("profiles").select("*").eq("id", share.ownerId).maybeSingle();
        if (pData) {
          friendProfile = {
            name: pData.name || friendProfile.name,
            email: pData.email || friendProfile.email,
            avatar: pData.avatar || friendProfile.avatar,
            bio: pData.bio || friendProfile.bio,
            avatarUrl: pData.avatar_url || ""
          };
        }
      } catch (e) {
        console.warn("Friend profile fetch notice:", e);
      }

      let friendBoards: Board[] = [];
      try {
        const { data: bData } = await supabase.from("boards").select("*").eq("user_id", share.ownerId);
        if (bData && bData.length > 0) {
          friendBoards = bData.map((b: any) => ({
            id: b.id,
            name: b.name,
            description: b.description || "",
            color: b.color || "#6366f1",
            lastModified: b.last_modified,
            userId: b.user_id,
            ownerName: b.owner_name || friendProfile.name,
            ownerEmail: b.owner_email || friendProfile.email,
            ownerAvatar: b.owner_avatar || friendProfile.avatar
          }));
        }
      } catch (e) {
        console.warn("Friend boards fetch notice:", e);
      }

      const boardIds = friendBoards.map(b => b.id);

      let friendColumns: Column[] = [];
      try {
        if (boardIds.length > 0) {
          const { data: cData } = await supabase.from("columns").select("*").in("board_id", boardIds);
          if (cData && cData.length > 0) {
            friendColumns = cData.map((c: any) => ({
              id: c.id,
              boardId: c.board_id || c.boardId,
              title: c.title
            }));
          }
        }
      } catch (e) {
        console.warn("Friend columns fetch notice:", e);
      }

      let friendTasks: Task[] = [];
      try {
        if (boardIds.length > 0) {
          const { data: tData } = await supabase.from("tasks").select("*").in("board_id", boardIds);
          if (tData && tData.length > 0) {
            friendTasks = tData.map((t: any) => ({
              id: t.id,
              title: t.title,
              description: t.description || "",
              priority: t.priority || "medium",
              dueDate: t.due_date || t.dueDate || "",
              assignees: t.assignees || [],
              labels: t.labels || [],
              subtasks: t.subtasks || [],
              comments: typeof t.comments === "number" ? t.comments : (Array.isArray(t.comments) ? t.comments.length : 0),
              attachments: typeof t.attachments === "number" ? t.attachments : (Array.isArray(t.attachments) ? t.attachments.length : 0),
              columnId: t.column_id || t.columnId,
              boardId: t.board_id || t.boardId,
              completed: t.completed || false
            }));
          }
        }
      } catch (e) {
        console.warn("Friend tasks fetch notice:", e);
      }

      let friendGoals: Goal[] = [];
      try {
        const { data: gData } = await supabase.from("goals").select("*").eq("user_id", share.ownerId);
        if (gData && gData.length > 0) {
          friendGoals = gData.map((g: any) => ({
            id: g.id,
            title: g.title,
            category: g.category || "Other",
            priority: g.priority || "medium",
            completed: g.completed,
            date: g.date,
            notes: g.notes || "",
            streakId: g.streak_id,
            status: g.status || "todo",
            startValue: g.start_value != null ? Number(g.start_value) : undefined,
            targetValue: g.target_value != null ? Number(g.target_value) : undefined,
            currentValue: g.current_value != null ? Number(g.current_value) : undefined,
            unit: g.unit || "",
            precision: g.precision != null ? Number(g.precision) : 1
          }));
        }
      } catch (e) {
        console.warn("Friend goals fetch notice:", e);
      }

      let friendStreakGoals: StreakGoal[] = [];
      try {
        const { data: sgData } = await supabase.from("streak_goals").select("*").eq("user_id", share.ownerId);
        if (sgData && sgData.length > 0) {
          friendStreakGoals = sgData.map((sg: any) => ({
            id: sg.id,
            title: sg.title,
            category: sg.category || "Other",
            priority: sg.priority || "medium",
            notes: sg.notes || "",
            startDate: sg.start_date,
            endDate: sg.end_date,
            frequency: sg.frequency,
            customDays: sg.custom_days || [],
            active: sg.active,
            createdAt: sg.created_at
          }));
        }
      } catch (e) {
        console.warn("Friend streak goals fetch notice:", e);
      }

      let friendChecklists: Checklist[] = [];
      try {
        const { data: cData } = await supabase.from("checklists").select("*").eq("user_id", share.ownerId);
        if (cData && cData.length > 0) {
          friendChecklists = cData.map((c: any) => ({
            id: c.id,
            title: c.title,
            dueDate: c.due_date,
            assignee: c.assignee || "",
            items: c.items || [],
            createdAt: c.created_at
          }));
        }
      } catch (e) {
        console.warn("Friend checklists fetch notice:", e);
      }

      const fallbackData: FriendDashboardData = {
        ownerProfile: friendProfile,
        boards: friendBoards,
        columns: friendColumns,
        tasks: friendTasks,
        goals: friendGoals,
        streakGoals: friendStreakGoals,
        checklists: friendChecklists,
        dailyMetadata: {}
      };
      setFriendDashboardData(fallbackData);
      try {
        localStorage.setItem("gt_friend_dashboard_data", JSON.stringify(fallbackData));
      } catch {}
    } finally {
      setIsLoadingFriendDashboard(false);
    }
  }, []);

  const switchToPersonalDashboard = useCallback(() => {
    setViewingFriendDashboard(null);
    setFriendDashboardData(null);
    try {
      localStorage.removeItem("gt_viewing_friend_dashboard");
      localStorage.removeItem("gt_friend_dashboard_data");
    } catch {}
    toast.success("Switched back to your personal dashboard");
  }, []);

  const fetchFriendBoardDetails = useCallback(async (boardId: string): Promise<{ board: Board; columns: Column[]; tasks: Task[] } | null> => {
    try {
      // 1. Try single-board RPC first
      try {
        const { data: rpcRes, error: rpcErr } = await supabase.rpc("get_friend_board_view", {
          board_id_param: boardId
        });
        if (!rpcErr && rpcRes && rpcRes.board) {
          const b = rpcRes.board;
          const loadedBoard: Board = {
            id: b.id,
            name: b.name,
            description: b.description || "",
            color: b.color || "#6366f1",
            lastModified: b.lastModified || b.last_modified || new Date().toISOString(),
            userId: b.userId || b.user_id,
            ownerName: b.ownerName || b.owner_name,
            ownerEmail: b.ownerEmail || b.owner_email,
            ownerAvatar: b.ownerAvatar || b.owner_avatar
          };
          const cols: Column[] = (rpcRes.columns || []).map((c: any) => ({
            id: c.id,
            title: c.title,
            boardId: c.boardId || c.board_id
          }));
          const tsks: Task[] = (rpcRes.tasks || []).map((t: any) => ({
            id: t.id,
            boardId: t.boardId || t.board_id,
            columnId: t.columnId || t.column_id,
            title: t.title,
            description: t.description || "",
            priority: t.priority || "medium",
            dueDate: t.dueDate || t.due_date || "",
            assignees: t.assignees || [],
            labels: t.labels || [],
            subtasks: t.subtasks || [],
            comments: typeof t.comments === "number" ? t.comments : (Array.isArray(t.comments) ? t.comments.length : 0),
            attachments: typeof t.attachments === "number" ? t.attachments : (Array.isArray(t.attachments) ? t.attachments.length : 0),
            completed: t.completed || false
          }));

          // Integrate into friendDashboardData
          setFriendDashboardData(prev => {
            if (!prev) return prev;
            const updatedBoards = prev.boards.some(x => x.id === loadedBoard.id) ? prev.boards : [...prev.boards, loadedBoard];
            const updatedCols = Array.from(new Map([...prev.columns, ...cols].map(c => [c.id, c])).values());
            const updatedTasks = Array.from(new Map([...prev.tasks, ...tsks].map(t => [t.id, t])).values());
            return {
              ...prev,
              boards: updatedBoards,
              columns: updatedCols,
              tasks: updatedTasks
            };
          });

          return { board: loadedBoard, columns: cols, tasks: tsks };
        }
      } catch (e) {
        console.warn("RPC get_friend_board_view notice, trying direct queries:", e);
      }

      // 2. Direct query fallback
      const { data: bData, error: bErr } = await supabase.from("boards").select("*").eq("id", boardId).maybeSingle();
      if (bErr || !bData) return null;

      const loadedBoard: Board = {
        id: bData.id,
        name: bData.name,
        description: bData.description || "",
        color: bData.color || "#6366f1",
        lastModified: bData.last_modified,
        userId: bData.user_id,
        ownerName: bData.owner_name,
        ownerEmail: bData.owner_email,
        ownerAvatar: bData.owner_avatar
      };

      const { data: cData } = await supabase.from("columns").select("*").eq("board_id", boardId);
      const cols: Column[] = (cData || []).map((c: any) => ({
        id: c.id,
        title: c.title,
        boardId: c.board_id || c.boardId
      }));

      const { data: tData } = await supabase.from("tasks").select("*").eq("board_id", boardId);
      const tsks: Task[] = (tData || []).map((t: any) => ({
        id: t.id,
        title: t.title,
        description: t.description || "",
        priority: t.priority || "medium",
        dueDate: t.due_date || t.dueDate || "",
        assignees: t.assignees || [],
        labels: t.labels || [],
        subtasks: t.subtasks || [],
        comments: typeof t.comments === "number" ? t.comments : (Array.isArray(t.comments) ? t.comments.length : 0),
        attachments: typeof t.attachments === "number" ? t.attachments : (Array.isArray(t.attachments) ? t.attachments.length : 0),
        columnId: t.column_id || t.columnId,
        boardId: t.board_id || t.boardId,
        completed: t.completed || false
      }));

      // Integrate into friendDashboardData
      setFriendDashboardData(prev => {
        if (!prev) return prev;
        const updatedBoards = prev.boards.some(x => x.id === loadedBoard.id) ? prev.boards : [...prev.boards, loadedBoard];
        const updatedCols = Array.from(new Map([...prev.columns, ...cols].map(c => [c.id, c])).values());
        const updatedTasks = Array.from(new Map([...prev.tasks, ...tsks].map(t => [t.id, t])).values());
        return {
          ...prev,
          boards: updatedBoards,
          columns: updatedCols,
          tasks: updatedTasks
        };
      });

      return { board: loadedBoard, columns: cols, tasks: tsks };
    } catch (err) {
      console.error("fetchFriendBoardDetails error:", err);
      return null;
    }
  }, []);

  // Restore friend dashboard view on reload if user was actively viewing one
  useEffect(() => {
    const saved = safeParse<DashboardShare | null>("gt_viewing_friend_dashboard", null);
    if (saved && (uid || getAuthUser()?.uid || localStorage.getItem("hactiq_auth_uid"))) {
      switchToFriendDashboard(saved);
    }
  }, [uid, switchToFriendDashboard]);

  // --- Task Comments ---
  const [taskComments, setTaskComments] = useState<Record<string, TaskComment[]>>({});

  useEffect(() => {
    if (!uid || !isAuthenticated) return;

    const channel = supabase
      .channel("rt-task-comments-all")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "task_comments"
        },
        async (payload) => {
          if (payload.eventType === "INSERT") {
            const c = payload.new;
            let authorName = "Team Member";
            let authorAvatar = "U";
            let authorAvatarUrl = "";
            try {
              const { data: prof } = await supabase
                .from("profiles")
                .select("name, avatar, avatar_url")
                .eq("id", c.user_id)
                .single();
              if (prof) {
                authorName = prof.name || authorName;
                authorAvatar = prof.avatar || authorAvatar;
                authorAvatarUrl = prof.avatar_url || "";
              }
            } catch (err) {
              // ignore
            }

            const newComment: TaskComment = {
              id: c.id,
              taskId: c.task_id,
              userId: c.user_id,
              commentText: c.comment_text,
              createdAt: c.created_at,
              userName: authorName,
              userAvatar: authorAvatar,
              userAvatarUrl: authorAvatarUrl
            };

            setTaskComments(prev => {
              const existing = prev[c.task_id] || [];
              if (existing.some(x => x.id === c.id)) return prev;
              return {
                ...prev,
                [c.task_id]: [...existing, newComment]
              };
            });

            // Update task comments count
            setTasks(prev => prev.map(t => t.id === c.task_id ? { ...t, comments: (t.comments || 0) + 1 } : t));
          } else if (payload.eventType === "DELETE") {
            const deletedId = payload.old.id;
            setTaskComments(prev => {
              const next: Record<string, TaskComment[]> = {};
              Object.entries(prev).forEach(([taskId, comments]) => {
                next[taskId] = comments.filter(c => c.id !== deletedId);
              });
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [uid, isAuthenticated]);

  const fetchTaskComments = useCallback(async (taskId: string): Promise<TaskComment[]> => {
    try {
      const { data, error } = await supabase
        .from("task_comments")
        .select(`
          id,
          task_id,
          user_id,
          comment_text,
          created_at,
          profiles:user_id (name, email, avatar, avatar_url)
        `)
        .eq("task_id", taskId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const mapped: TaskComment[] = (data || []).map((c: any) => ({
        id: c.id,
        taskId: c.task_id,
        userId: c.user_id,
        commentText: c.comment_text,
        createdAt: c.created_at,
        userName: c.profiles?.name || "Team Member",
        userAvatar: c.profiles?.avatar || "U",
        userAvatarUrl: c.profiles?.avatar_url || ""
      }));

      setTaskComments(prev => ({ ...prev, [taskId]: mapped }));
      return mapped;
    } catch (err) {
      console.error("Failed to load task comments:", err);
      return [];
    }
  }, []);

  const addTaskComment = useCallback(async (taskId: string, commentText: string): Promise<TaskComment | null> => {
    const currentUserId = getAuthUser()?.uid;
    if (!currentUserId || !commentText.trim()) return null;

    const newCommentTemp: TaskComment = {
      id: `comment_${Date.now()}`,
      taskId,
      userId: currentUserId,
      commentText: commentText.trim(),
      createdAt: new Date().toISOString(),
      userName: userProfile?.name || getAuthUser()?.displayName || "You",
      userAvatar: userProfile?.avatar || "U",
      userAvatarUrl: userProfile?.avatarUrl || ""
    };

    setTaskComments(prev => ({
      ...prev,
      [taskId]: [...(prev[taskId] || []), newCommentTemp]
    }));

    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, comments: (t.comments || 0) + 1 } : t));

    if (isAuthenticated) {
      const { data, error } = await supabase
        .from("task_comments")
        .insert({
          task_id: taskId,
          user_id: currentUserId,
          comment_text: commentText.trim()
        })
        .select()
        .single();

      if (error) {
        console.error("Failed to save comment in database:", error);
      } else if (data) {
        setTaskComments(prev => ({
          ...prev,
          [taskId]: (prev[taskId] || []).map(c => c.id === newCommentTemp.id ? { ...c, id: data.id } : c)
        }));
      }
    }

    return newCommentTemp;
  }, [userProfile, isAuthenticated]);

  const deleteTaskComment = useCallback(async (commentId: string, taskId: string) => {
    setTaskComments(prev => ({
      ...prev,
      [taskId]: (prev[taskId] || []).filter(c => c.id !== commentId)
    }));

    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, comments: Math.max(0, (t.comments || 1) - 1) } : t));

    if (isAuthenticated) {
      await supabase.from("task_comments").delete().eq("id", commentId);
    }
    toast.success("Comment deleted");
  }, [isAuthenticated]);

  // --- Goal Template Sharing & Deadlines ---
  const getTemplateShareLink = useCallback((templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    const code = template?.shareCode || templateId;
    return `${window.location.origin}/template/share/${code}`;
  }, [templates]);

  const getSharedTemplate = useCallback(async (shareCodeOrId: string): Promise<GoalTemplate | null> => {
    const existing = templates.find(t => t.id === shareCodeOrId || t.shareCode === shareCodeOrId);
    if (existing && existing.items && existing.items.length > 0) return existing;

    try {
      // Primary path: SECURITY DEFINER RPC (works even with strict owner-only RLS)
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_shared_template", {
        share_code_param: shareCodeOrId
      });

      if (!rpcError && rpcData) {
        const items: GoalTemplateItem[] = (Array.isArray(rpcData.items) ? rpcData.items : []).map((item: any) => ({
          id: item.id,
          template_id: item.template_id ?? rpcData.id,
          title: item.title,
          category: item.category || "Other",
          priority: item.priority || "medium",
          notes: item.notes || "",
          startValue: item.start_value != null ? Number(item.start_value) : (item.startValue != null ? Number(item.startValue) : undefined),
          targetValue: item.target_value != null ? Number(item.target_value) : (item.targetValue != null ? Number(item.targetValue) : undefined),
          currentValue: item.current_value != null ? Number(item.current_value) : (item.currentValue != null ? Number(item.currentValue) : undefined),
          unit: item.unit || undefined,
          precision: item.precision != null ? Number(item.precision) : undefined
        }));

        return {
          id: rpcData.id,
          name: rpcData.name,
          description: rpcData.description || "",
          dueDate: rpcData.due_date || "",
          shareCode: rpcData.share_code || "",
          items
        };
      }

      // Fallback for owner viewing their own template before RPC is deployed
      let query = supabase.from("goal_templates").select("id, name, description, due_date, share_code, user_id, items");
      if (shareCodeOrId.startsWith("tpl_")) {
        query = query.eq("share_code", shareCodeOrId);
      } else {
        query = query.eq("id", shareCodeOrId);
      }

      const { data: tplData, error: tplError } = await query.maybeSingle();
      if (tplError || !tplData) return null;

      let items: GoalTemplateItem[] = [];
      if (Array.isArray(tplData.items) && tplData.items.length > 0) {
        items = tplData.items;
      } else {
        const { data: itemsData } = await supabase
          .from("goal_template_items")
          .select("id, template_id, title, category, priority, notes, start_value, target_value, current_value, unit, precision")
          .eq("template_id", tplData.id);

        items = (itemsData || []).map((item: any) => ({
          id: item.id,
          template_id: item.template_id,
          title: item.title,
          category: item.category,
          priority: item.priority,
          notes: item.notes,
          startValue: item.start_value != null ? Number(item.start_value) : undefined,
          targetValue: item.target_value != null ? Number(item.target_value) : undefined,
          currentValue: item.current_value != null ? Number(item.current_value) : undefined,
          unit: item.unit || undefined,
          precision: item.precision != null ? Number(item.precision) : undefined
        }));
      }

      return {
        id: tplData.id,
        user_id: tplData.user_id,
        name: tplData.name,
        description: tplData.description || "",
        dueDate: tplData.due_date || "",
        shareCode: tplData.share_code || "",
        items
      };
    } catch (err) {
      console.error("Failed to load shared template:", err);
      return null;
    }
  }, [templates]);

  const importSharedTemplate = useCallback(async (template: GoalTemplate) => {
    const userId = uid || getAuthUser()?.uid;
    const newId = `gt_${Date.now()}`;
    const newItems: GoalTemplateItem[] = (template.items || []).map((item, index) => ({
      id: `gti${Date.now()}-${index}`,
      template_id: newId,
      title: item.title,
      category: item.category,
      priority: item.priority,
      notes: item.notes,
      startValue: item.startValue,
      targetValue: item.targetValue,
      currentValue: item.currentValue ?? item.startValue ?? 0,
      unit: item.unit,
      precision: item.precision
    }));

    const imported: GoalTemplate = {
      id: newId,
      user_id: userId,
      name: `${template.name} (Copy)`,
      description: template.description,
      dueDate: template.dueDate,
      shareCode: `tpl_${Math.random().toString(36).substring(2, 10)}`,
      items: newItems
    };

    setTemplates(prev => [imported, ...prev]);
    setRawTemplates(prev => [imported, ...prev]);

    const currentCached = safeParse("gt_templates", initialTemplates);
    localStorage.setItem("gt_templates", JSON.stringify([imported, ...currentCached.filter((x: any) => x.id !== newId)]));

    if (userId && isAuthenticated) {
      const { error } = await supabase.from("goal_templates").insert({
        id: newId,
        user_id: userId,
        name: imported.name,
        description: imported.description,
        due_date: imported.dueDate || "",
        share_code: imported.shareCode,
        items: newItems
      });

      if (error) {
        console.warn("Retrying import without items jsonb:", error);
        await supabase.from("goal_templates").insert({
          id: newId,
          user_id: userId,
          name: imported.name,
          description: imported.description,
          due_date: imported.dueDate || "",
          share_code: imported.shareCode
        });
      }

      const dbItems = newItems.map(i => ({
        id: i.id,
        template_id: newId,
        title: i.title,
        category: i.category,
        priority: i.priority,
        notes: i.notes,
        start_value: i.startValue ?? null,
        target_value: i.targetValue ?? null,
        current_value: i.currentValue ?? null,
        unit: i.unit ?? null,
        precision: i.precision ?? null
      }));

      await supabase.from("goal_template_items").insert(dbItems);
    }

    toast.success(`Goal "${template.name}" added to your goals!`);
  }, [uid, isAuthenticated, setRawTemplates]);

  const setDayMetadata = useCallback((date: string, metadata: Partial<DayMetadata>) => {
    const userId = getAuthUser()?.uid;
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
    if (!streak.startDate || !streak.endDate) return [];

    const [sY, sM, sD] = streak.startDate.split("-").map(Number);
    const [eY, eM, eD] = streak.endDate.split("-").map(Number);
    if (!sY || !sM || !sD || !eY || !eM || !eD) return [];

    const start = new Date(sY, sM - 1, sD, 0, 0, 0, 0);
    const end = new Date(eY, eM - 1, eD, 0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // If streak starts after today, nothing to generate yet
    if (today < start) return [];

    // Target end date is strictly capped at today — tasks never generate into the future!
    const targetEnd = end < today ? end : today;
    if (start > targetEnd) return [];

    // 13-month cutoff window
    const thirteenMonthsAgo = subMonths(today, 13);
    thirteenMonthsAgo.setHours(0, 0, 0, 0);

    // Start strictly from the habit's declared startDate, capped at 13 months ago
    const effectiveStart = start < thirteenMonthsAgo ? thirteenMonthsAgo : start;
    if (effectiveStart > targetEnd) return [];

    const daysToCheck = eachDayOfInterval({
      start: effectiveStart,
      end: targetEnd
    });

    const newGoals: Goal[] = [];

    for (const d of daysToCheck) {
      const dStr = format(d, "yyyy-MM-dd");
      const dayOfWeek = d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat

      let shouldGenerate = false;
      if (streak.frequency === 'daily') shouldGenerate = true;
      else if (streak.frequency === 'weekdays' && dayOfWeek >= 1 && dayOfWeek <= 5) shouldGenerate = true;
      else if (streak.frequency === 'weekends' && (dayOfWeek === 0 || dayOfWeek === 6)) shouldGenerate = true;
      else if (streak.frequency === 'custom' && streak.customDays?.includes(dayOfWeek)) shouldGenerate = true;

      if (shouldGenerate) {
        const exists = currentGoals.some(g => (g.streakId === streak.id || g.id === `sg_${streak.id}_${dStr}`) && g.date === dStr);
        if (!exists) {
          newGoals.push({
            id: `sg_${streak.id}_${dStr}`,
            title: streak.title,
            category: streak.category,
            priority: streak.priority,
            notes: streak.notes,
            completed: false,
            streakId: streak.id,
            date: dStr,
            status: "todo"
          });
        }
      }
    }

    return newGoals;
  }, []);

  const addChecklist = useCallback((checklist: Omit<Checklist, "id" | "createdAt">) => {
    if (guardFriendView()) return;
    const userId = getAuthUser()?.uid;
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
  }, [isAuthenticated, setChecklists, guardFriendView]);

  const updateChecklist = useCallback((id: string, updates: Partial<Checklist>) => {
    if (guardFriendView()) return;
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

        return updated;
      }
      return c;
    }));
  }, [isAuthenticated, setChecklists, guardFriendView]);

  const deleteChecklist = useCallback((id: string) => {
    if (guardFriendView()) return;
    setChecklists(prev => {
      const c = prev.find(x => x.id === id);
      if (c) {
        if (isAuthenticated) {
          supabase.from("checklists").delete().eq("id", id).then(({ error }) => {
            if (error) console.error("Error deleting checklist from database:", error);
          });
        }
      }
      return prev.filter(x => x.id !== id);
    });
  }, [isAuthenticated, setChecklists, guardFriendView]);

  const addStreakGoal = useCallback((streakGoal: Omit<StreakGoal, "id" | "createdAt">) => {
    if (guardFriendView()) return;
    const userId = getAuthUser()?.uid;
    const newId = `sg${Date.now()}`;
    const newStreak: StreakGoal = {
      ...streakGoal,
      id: newId,
      createdAt: new Date().toISOString()
    };
    setStreakGoals(prev => [...prev, newStreak]);

    // Optimistically generate instances for the new streak
    setGoals(prevGoals => {
      const newlyGenerated = generateMissingStreakInstances(newStreak, prevGoals);
      if (newlyGenerated.length === 0) return prevGoals;

      if (userId && isAuthenticated) {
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
        const CHUNK_SIZE = 100;
        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          const chunk = rows.slice(i, i + CHUNK_SIZE);
          supabase.from("goals")
            .upsert(chunk, { onConflict: "id" })
            .then(({ error }) => {
              if (error) console.error("Error saving newly added streak instances in database:", error);
            });
        }
      }

      return [...newlyGenerated, ...prevGoals];
    });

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
  }, [isAuthenticated, guardFriendView, generateMissingStreakInstances]);

  const updateStreakGoal = useCallback((id: string, updates: Partial<StreakGoal>) => {
    if (guardFriendView()) return;
    setStreakGoals(prev => prev.map(sg => sg.id === id ? { ...sg, ...updates } : sg));

    // Also update associated uncompleted goals if title, category, priority, or notes changed
    if (updates.title !== undefined || updates.category !== undefined || updates.priority !== undefined || updates.notes !== undefined) {
      setGoals(prev => prev.map(g => {
        if (g.streakId === id && !g.completed) {
          return {
            ...g,
            title: updates.title !== undefined ? updates.title : g.title,
            category: updates.category !== undefined ? updates.category : g.category,
            priority: updates.priority !== undefined ? updates.priority : g.priority,
            notes: updates.notes !== undefined ? updates.notes : g.notes
          };
        }
        return g;
      }));

      if (isAuthenticated) {
        const goalUpdates: any = {};
        if (updates.title !== undefined) goalUpdates.title = updates.title;
        if (updates.category !== undefined) goalUpdates.category = updates.category;
        if (updates.priority !== undefined) goalUpdates.priority = updates.priority;
        if (updates.notes !== undefined) goalUpdates.notes = updates.notes;

        supabase.from("goals")
          .update(goalUpdates)
          .eq("streak_id", id)
          .eq("completed", false)
          .then(({ error }) => {
            if (error) console.error("Error updating associated goals in database:", error);
          });
      }
    }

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
  }, [isAuthenticated, guardFriendView]);

  const deleteStreakGoal = useCallback((id: string) => {
    if (guardFriendView()) return;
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
  }, [isAuthenticated, guardFriendView]);

  const regenerateAllStreakGoals = useCallback(() => {
    if (isFriendView) return;
    if (isLoadingGoals || isLoadingStreakGoals) {
      console.log("[Streak Gen] Waiting for goals or streak goals to finish loading...");
      return;
    }

    const todayStr = getLocalDateString();
    const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");

    setGoals(prevGoals => {
      const streakMap = new Map(streakGoals.map(s => [s.id, s]));

      // 1. Purge anything older than 13 months (data retention rule)
      // 2. Ensure uncompleted future streak goals never exist ahead of time (date > todayStr)
      // 3. Ensure streak goals earlier than declared startDate never exist (date < streak.startDate)
      const cleanedPrevGoals = prevGoals.filter(g => {
        if (g.date && g.date < cutoffDateStr) return false;
        if (!g.streakId) return true;
        if (g.date > todayStr && !g.completed) return false;
        const streak = streakMap.get(g.streakId);
        if (streak && streak.startDate && g.date < streak.startDate) return false;
        return true;
      });

      let newlyGenerated: Goal[] = [];
      streakGoals.forEach(sg => {
        newlyGenerated = [...newlyGenerated, ...generateMissingStreakInstances(sg, [...cleanedPrevGoals, ...newlyGenerated])];
      });
      if (newlyGenerated.length === 0 && cleanedPrevGoals.length === prevGoals.length) return prevGoals;

      // Optimistic background save of all newly generated goals to Supabase in chunks of 100
      const userId = getAuthUser()?.uid;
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
        
        const CHUNK_SIZE = 100;
        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          const chunk = rows.slice(i, i + CHUNK_SIZE);
          supabase.from("goals")
            .upsert(chunk, { onConflict: "id" })
            .then(({ error }) => {
              if (error) console.error("Error saving regenerated streak instances to database:", error);
            });
        }
      }

      // Also clean up any invalid streak instances (future, pre-startDate, or older than 13 months) from database
      if (userId && isAuthenticated && cleanedPrevGoals.length < prevGoals.length) {
        const removedIds = prevGoals
          .filter(g => !cleanedPrevGoals.some(c => c.id === g.id))
          .map(g => g.id);
        if (removedIds.length > 0) {
          const CHUNK_SIZE = 100;
          for (let i = 0; i < removedIds.length; i += CHUNK_SIZE) {
            const chunk = removedIds.slice(i, i + CHUNK_SIZE);
            supabase.from("goals")
              .delete()
              .in("id", chunk)
              .then(({ error }) => {
                if (error) console.error("Error cleaning up invalid streak instances from database:", error);
              });
          }
        }
      }

      return [...newlyGenerated, ...cleanedPrevGoals];
    });
  }, [streakGoals, generateMissingStreakInstances, isAuthenticated, isLoadingGoals, isLoadingStreakGoals, isFriendView]);

  // One-time cleanup script for 13-month data retention purge & duplicate streak goals
  useEffect(() => {
    if (!isAuthenticated || !uid || isFriendView) return;

    const runCleanup = async () => {
      try {
        const cutoffDateStr = format(subMonths(new Date(), 13), "yyyy-MM-dd");

        // 1. Purge goals older than 13 months from database (strict 13-month data retention policy)
        const { error: purgeGoalsErr } = await supabase
          .from("goals")
          .delete()
          .eq("user_id", uid)
          .lt("date", cutoffDateStr);
        if (purgeGoalsErr) {
          console.error("[Retention Purge] Error deleting goals older than 13 months:", purgeGoalsErr.message);
        } else {
          console.log("[Retention Purge] Goals older than 13 months deleted from database successfully.");
        }

        // 2. Purge day_metadata older than 13 months from database
        const { error: purgeMetaErr } = await supabase
          .from("day_metadata")
          .delete()
          .eq("user_id", uid)
          .lt("date", cutoffDateStr);
        if (purgeMetaErr) {
          console.error("[Retention Purge] Error deleting day_metadata older than 13 months:", purgeMetaErr.message);
        } else {
          console.log("[Retention Purge] Day metadata older than 13 months deleted from database successfully.");
        }

        // 3. Check for and clean up any duplicate streak goals within retention window
        console.log("[Cleanup] Checking for duplicate streak goals in database...");
        const { data: allGoals, error } = await supabase
          .from("goals")
          .select("*")
          .eq("user_id", uid)
          .gte("date", cutoffDateStr);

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

            // Keep the first (best), mark the rest for deletion
            for (let i = 1; i < group.length; i++) {
              toDeleteIds.push(group[i].id);
            }
          }
        });

        if (toDeleteIds.length > 0) {
          console.log(`[Cleanup] Found ${toDeleteIds.length} duplicate streak goals. Deleting...`);
          const CHUNK_SIZE = 100;
          for (let i = 0; i < toDeleteIds.length; i += CHUNK_SIZE) {
            const chunk = toDeleteIds.slice(i, i + CHUNK_SIZE);
            const { error: deleteError } = await supabase
              .from("goals")
              .delete()
              .in("id", chunk);
            if (deleteError) {
              console.error("[Cleanup] Error deleting duplicate goals batch:", deleteError.message);
            }
          }
          console.log(`[Cleanup] Cleaned up ${toDeleteIds.length} duplicate goal entries successfully.`);
          toast.success(`Automatically cleaned up ${toDeleteIds.length} duplicate streak goals.`);
          
          // Optimistically update local state so the UI reflects it immediately
          setGoals(prev => prev.filter(g => !toDeleteIds.includes(g.id)));
        } else {
          console.log("[Cleanup] No duplicate streak goals found in database.");
        }
      } catch (err) {
        console.error("[Cleanup] Unexpected error running cleanup:", err);
      }
    };

    runCleanup();
  }, [isAuthenticated, uid, setGoals, isFriendView]);

  const setGroqApiKey = useCallback((key: string) => {
    setGroqApiKeyInternal(key);
    const userId = getAuthUser()?.uid;
    if (userId && isAuthenticated) {
      supabase.from("user_preferences").upsert({
        id: userId,
        groq_api_key: key
      }).then(({ error }) => {
        if (error) console.error("Error saving Groq key in database:", error);
      });
    }
  }, [isAuthenticated]);

  // Run regeneration on load, whenever streakGoals changes, and on tab focus
  useEffect(() => {
    if (isFriendView) return;
    regenerateAllStreakGoals();

    const handleFocus = () => {
      regenerateAllStreakGoals();
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [streakGoals, regenerateAllStreakGoals, isFriendView]);

  // Derive effective data for seamless across-app friend dashboard viewing
  const effectiveBoards = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.boards || []) : boards;
  }, [isFriendView, friendDashboardData, boards]);

  const effectiveColumns = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.columns || []) : columns;
  }, [isFriendView, friendDashboardData, columns]);

  const effectiveTasks = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.tasks || []) : tasks;
  }, [isFriendView, friendDashboardData, tasks]);

  const effectiveGoals = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.goals || []) : goals;
  }, [isFriendView, friendDashboardData, goals]);

  const effectiveStreakGoals = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.streakGoals || []) : streakGoals;
  }, [isFriendView, friendDashboardData, streakGoals]);

  const effectiveChecklists = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.checklists || []) : checklists;
  }, [isFriendView, friendDashboardData, checklists]);

  const effectiveDailyMetadata = useMemo(() => {
    return isFriendView && friendDashboardData ? (friendDashboardData.dailyMetadata || {}) : dailyMetadata;
  }, [isFriendView, friendDashboardData, dailyMetadata]);

  const effectiveUserProfile = useMemo(() => {
    if (isFriendView && friendDashboardData?.ownerProfile) {
      return friendDashboardData.ownerProfile;
    }
    if (isFriendView && viewingFriendDashboard) {
      return {
        name: viewingFriendDashboard.ownerName,
        email: viewingFriendDashboard.ownerEmail,
        avatar: viewingFriendDashboard.ownerAvatar || (viewingFriendDashboard.ownerName ? viewingFriendDashboard.ownerName.slice(0, 2).toUpperCase() : "FR"),
        bio: "Hactiq User",
        avatarUrl: viewingFriendDashboard.ownerAvatarUrl || ""
      };
    }
    return userProfile;
  }, [isFriendView, friendDashboardData, viewingFriendDashboard, userProfile]);

  return (
    <AppContext.Provider value={{
      boards: effectiveBoards,
      columns: effectiveColumns,
      tasks: effectiveTasks,
      theme,
      checklists: effectiveChecklists,
      createBoard, updateBoard, deleteBoard, createTask, updateTask, deleteTask, moveTask,
      addColumn, updateColumn, deleteColumn, setTheme, getAvatarColor, avatarColors: avatarColorMap,
      goals: effectiveGoals,
      streakGoals: effectiveStreakGoals,
      templates,
      dailyMetadata: effectiveDailyMetadata,
      groqApiKey,
      aiFeaturesConfig,
      customConfig,
      addGoal, updateGoal, updateGoalProgress, deleteGoal, toggleGoal, carryForwardGoal, addTemplate, updateTemplate, updateTemplateItemProgress, deleteTemplate, setDayMetadata,
      addStreakGoal, updateStreakGoal, deleteStreakGoal, regenerateAllStreakGoals, generateMissingStreakInstances,
      addChecklist, updateChecklist, deleteChecklist,
      boardMembers, fetchBoardMembers, inviteMemberToBoard, removeMemberFromBoard, getBoardInviteLink, updateBoardInviteRole, joinBoardByInviteCode, getBoardRole,
      getBoardPublicShareLink, toggleBoardPublicView, getPublicBoardView,
      taskComments, fetchTaskComments, addTaskComment, deleteTaskComment,
      // Dashboard Sharing / Friends
      dashboardShares: mySharedDashboards,
      sharedWithMeDashboards,
      viewingFriendDashboard,
      friendDashboardData,
      isLoadingFriendDashboard,
      isFriendView,
      shareDashboardWithEmail,
      revokeDashboardShare,
      switchToFriendDashboard,
      switchToPersonalDashboard,
      refreshDashboardShares,
      fetchFriendBoardDetails,
      getTemplateShareLink, getSharedTemplate, importSharedTemplate,
      setGroqApiKey, toggleAiFeature, updateCustomConfig,
      userProfile: effectiveUserProfile,
      updateUserProfile,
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

