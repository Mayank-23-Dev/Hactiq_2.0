import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router";
import { Toaster } from "./components/ui/sonner";
import { AppProvider } from "./store";
import { AuthProvider } from "../contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { HomeRoute } from "./components/HomeRoute";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { DesktopReminderScheduler } from "../components/desktop/DesktopReminderScheduler";

// Lazy-load heavy views so startup stays instant and JS bundles split cleanly
const BoardPage = lazy(() => import("./components/Board").then((m) => ({ default: m.BoardPage })));
const Settings = lazy(() => import("../pages/Settings"));
const GoalTracker = lazy(() => import("./components/goals/GoalTracker").then((m) => ({ default: m.GoalTracker })));
const YesterdayView = lazy(() => import("./components/goals/YesterdayView").then((m) => ({ default: m.YesterdayView })));
const CalendarView = lazy(() => import("./components/goals/CalendarView").then((m) => ({ default: m.CalendarView })));
const TemplatesView = lazy(() => import("./components/goals/TemplatesView").then((m) => ({ default: m.TemplatesView })));
const StreakGoals = lazy(() => import("./components/goals/StreakGoals").then((m) => ({ default: m.StreakGoals })));
const GoalBoard = lazy(() => import("./components/goals/GoalBoard").then((m) => ({ default: m.GoalBoard })));
const WorkspacesPage = lazy(() => import("../pages/WorkspacesPage"));
const StatsView = lazy(() => import("../pages/StatsView"));
const ArchivePage = lazy(() => import("../pages/ArchivePage"));
const LoginPage = lazy(() => import("../pages/LoginPage"));
const SignupPage = lazy(() => import("../pages/SignupPage"));
const AuthActionPage = lazy(() => import("../pages/AuthActionPage"));
const AuthCallbackPage = lazy(() => import("../pages/AuthCallbackPage"));
const OnboardingPage = lazy(() => import("../pages/OnboardingPage"));
const ChecklistsPage = lazy(() => import("../pages/ChecklistsPage").then((m) => ({ default: m.ChecklistsPage })));
const JoinBoardPage = lazy(() => import("../pages/JoinBoardPage"));
const SharedTemplatePage = lazy(() => import("../pages/SharedTemplatePage"));
const PublicBoardViewPage = lazy(() => import("../pages/PublicBoardViewPage"));
const QuickAddPage = lazy(() => import("../pages/QuickAddPage"));

function RouteFallback() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <div className="w-5 h-5 rounded-full border-2 border-border border-t-[#2563eb] animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Floating Desktop Quick-Add Window */}
              <Route path="/quick-add" element={<QuickAddPage />} />

              {/* Public / Desktop Onboarding Routes */}
              <Route path="/" element={<ErrorBoundary><HomeRoute /></ErrorBoundary>} />
              <Route path="/onboarding" element={<OnboardingPage initialMode="login" />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<SignupPage />} />
              <Route path="/auth/action" element={<AuthActionPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/join/:inviteCode" element={<JoinBoardPage />} />
              <Route path="/template/share/:shareCode" element={<SharedTemplatePage />} />
              <Route path="/board/view/:shareCode" element={<PublicBoardViewPage />} />

              {/* Protected Desktop App Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="/board/:id" element={<BoardPage />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/boards" element={<WorkspacesPage />} />

                {/* Flat navigation routes */}
                <Route path="/today" element={<GoalTracker />} />
                <Route path="/goals" element={<TemplatesView />} />
                <Route path="/goal-board" element={<GoalBoard />} />
                <Route path="/streak-goals" element={<StreakGoals />} />
                <Route path="/checklists" element={<ChecklistsPage />} />
                <Route path="/yesterday" element={<YesterdayView />} />
                <Route path="/calendar" element={<CalendarView />} />
                <Route path="/stats" element={<StatsView />} />
                <Route path="/archive" element={<ArchivePage />} />
                <Route path="/templates" element={<TemplatesView />} />

                {/* Legacy fallback routes */}
                <Route path="/goals/streaks" element={<StreakGoals />} />
                <Route path="/goals/yesterday" element={<YesterdayView />} />
                <Route path="/goals/calendar" element={<CalendarView />} />
                <Route path="/goals/stats" element={<StatsView />} />
                <Route path="/goals/database" element={<ArchivePage />} />
                <Route path="/goals/templates" element={<TemplatesView />} />
                <Route path="/all-goals" element={<ArchivePage />} />
              </Route>
            </Routes>
          </Suspense>
          <DesktopReminderScheduler />
          <Toaster position="bottom-right" richColors />
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
