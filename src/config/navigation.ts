import {
  Home,
  CalendarCheck2,
  Kanban,
  ListChecks,
  Flame,
  Calendar,
  BarChart3,
  Target,
  Grid3x3,
  Settings,
} from "lucide-react";

export const navItems = [
  { label: "Home", icon: Home, path: "/" },
  { label: "Today", icon: CalendarCheck2, path: "/today" },
  { label: "Goal Board", icon: Kanban, path: "/goal-board" },
  { label: "Goals", icon: Target, path: "/goals" },
  { label: "Boards", icon: Grid3x3, path: "/boards" },
  { label: "Checklists", icon: ListChecks, path: "/checklists" },
  { label: "Habits", icon: Flame, path: "/streak-goals" },
  { label: "Insights", icon: BarChart3, path: "/stats" },
  { label: "Calendar", icon: Calendar, path: "/calendar" },
  { label: "Settings", icon: Settings, path: "/settings" },
];
