import {
  LayoutDashboard,
  CalendarCheck2,
  Kanban,
  ListChecks,
  Flame,
  ArrowLeft,
  Calendar,
  BarChart3,
  Archive,
  Target,
  Grid3x3,
  Settings
} from "lucide-react";

export const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Tasks", icon: CalendarCheck2, path: "/today" },
  { label: "Kanban Board", icon: Kanban, path: "/goal-board" },
  { label: "Goals", icon: Target, path: "/goals" },
  { label: "Workspaces", icon: Grid3x3, path: "/boards" },
  { label: "Checklists", icon: ListChecks, path: "/checklists" },
  { label: "Habits", icon: Flame, path: "/streak-goals" },
  { label: "Insights", icon: BarChart3, path: "/stats" },
  { label: "Calendar", icon: Calendar, path: "/calendar" },
  { label: "Reflection & Review", icon: ArrowLeft, path: "/yesterday" },
  { label: "Archive", icon: Archive, path: "/archive" },
  { label: "Settings", icon: Settings, path: "/settings" },
];
