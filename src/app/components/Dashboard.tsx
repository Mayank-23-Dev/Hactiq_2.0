// src/app/components/Dashboard.tsx
import { useState } from "react";
import { useNavigate, Link } from "react-router";
import {
  Plus,
  Trash2,
  X,
  Check,
  Flame,
  Kanban,
  Target,
  ArrowRight,
  Sparkles,
  CheckSquare,
  ListChecks,
} from "lucide-react";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { useApp } from "../store";
import { Layout } from "./Layout";
import { calculateCurrentStreak } from "../../lib/stats-helper";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

const BOARD_COLORS = [
  "#2563eb",
  "#16a34a",
  "#ea580c",
  "#7c3aed",
  "#0a0a0a",
  "#525252",
];

export function Dashboard() {
  const {
    boards,
    tasks,
    createBoard,
    deleteBoard,
    userProfile,
    isLoadingData,
    goals,
    addGoal,
    toggleGoal,
    streakGoals,
    checklists,
    viewingFriendDashboard,
    friendDashboardData,
    isLoadingFriendDashboard,
  } = useApp();
  const navigate = useNavigate();

  const [showCreateBoard, setShowCreateBoard] = useState(false);
  const [newBoardName, setNewBoardName] = useState("");
  const [newBoardDesc, setNewBoardDesc] = useState("");
  const [newBoardColor, setNewBoardColor] = useState(BOARD_COLORS[0]);

  const [quickGoalTitle, setQuickGoalTitle] = useState("");
  const [bannerDismissed, setBannerDismissed] = useState(
    () => localStorage.getItem("hactiq_home_banner_dismissed") === "true"
  );

  const isFriendView = Boolean(viewingFriendDashboard);
  const activeProfile =
    isFriendView && friendDashboardData?.ownerProfile
      ? friendDashboardData.ownerProfile
      : isFriendView && viewingFriendDashboard
      ? { name: viewingFriendDashboard.ownerName }
      : userProfile;

  const activeBoards = isFriendView ? friendDashboardData?.boards || [] : boards;
  const activeTasks = isFriendView ? friendDashboardData?.tasks || [] : tasks;
  const activeGoals = isFriendView ? friendDashboardData?.goals || [] : goals || [];
  const activeStreakGoals = isFriendView
    ? friendDashboardData?.streakGoals || []
    : streakGoals || [];
  const activeChecklists = isFriendView
    ? friendDashboardData?.checklists || []
    : checklists || [];

  const firstName = (activeProfile?.name || "there").split(" ")[0];
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const formattedDate = format(new Date(), "EEEE, MMM d");

  const todayGoals = activeGoals.filter((g) => g && g.date === todayStr);
  const completedToday = todayGoals.filter((g) => g.completed).length;
  const totalCompleted = activeGoals.filter((g) => g && g.completed).length;
  const activeHabits = activeStreakGoals.filter((s) => s && s.active);
  const currentStreak = calculateCurrentStreak(activeGoals);

  const last7Limit = format(subDays(new Date(), 7), "yyyy-MM-dd");
  const last7Goals = activeGoals.filter((g) => g && g.date && g.date >= last7Limit);
  const last7Done = last7Goals.filter((g) => g.completed).length;
  const weeklyRate = last7Goals.length > 0 ? Math.round((last7Done / last7Goals.length) * 100) : 0;

  const handleQuickAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFriendView) {
      toast.error("Cannot add goals in read-only friend view.");
      return;
    }
    const title = quickGoalTitle.trim();
    if (!title) return;
    addGoal({
      title,
      category: "Personal",
      priority: "medium",
      completed: false,
      date: todayStr,
      notes: "",
      status: "todo",
    });
    setQuickGoalTitle("");
    toast.success("Goal added to Today");
  };

  const handleCreateBoard = () => {
    if (isFriendView) {
      toast.error("Cannot create boards in read-only friend view.");
      return;
    }
    if (!newBoardName.trim()) return;
    createBoard(newBoardName.trim(), newBoardDesc.trim(), newBoardColor);
    toast.success(`Board "${newBoardName.trim()}" created`);
    setNewBoardName("");
    setNewBoardDesc("");
    setNewBoardColor(BOARD_COLORS[0]);
    setShowCreateBoard(false);
  };

  const handleDeleteBoard = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    if (isFriendView) return;
    deleteBoard(id);
    toast.success(`Board "${name}" deleted`);
  };

  const hasCachedContent =
    activeBoards.length > 0 || activeGoals.length > 0 || activeChecklists.length > 0;

  if ((isLoadingData && !hasCachedContent) || isLoadingFriendDashboard) {
    return (
      <Layout title="Home">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-6">
          <div className="space-y-5">
            <div className="h-9 w-64 bg-muted rounded-[8px] animate-pulse" />
            <div className="h-24 w-full bg-muted rounded-[12px] animate-pulse" />
            <div className="h-72 w-full bg-muted rounded-[12px] animate-pulse" />
          </div>
          <div className="space-y-4">
            <div className="h-44 bg-muted rounded-[12px] animate-pulse" />
            <div className="h-32 bg-muted rounded-[12px] animate-pulse" />
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Home">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-7">
        {/* Two-column Wispr-Flow-style Desktop Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_272px] gap-6 items-start">
          {/* Center Column */}
          <div className="space-y-5 min-w-0">
            {/* Greeting */}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="font-display-heading text-[30px] sm:text-[34px] leading-[1.15] text-foreground">
                Welcome back, {firstName}
              </h1>
              <span className="text-[12px] font-mono text-muted-foreground">
                {formattedDate}
              </span>
            </div>

            {/* Quiet Dismissible Banner */}
            {!bannerDismissed && !isFriendView && (
              <div className="relative rounded-[12px] border border-border bg-[#f5f5f5] dark:bg-muted p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 dub-dot-grid overflow-hidden">
                <div className="space-y-1 pr-6">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-card border border-border text-[11px] font-medium text-[#2563eb] mb-1">
                    <Sparkles className="w-3 h-3" />
                    Desktop Workspace
                  </div>
                  <p className="text-[15px] font-semibold text-foreground">
                    Plan your day in one quiet place
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    Track daily goals, recurring streaks, and project boards without switching tabs.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate("/today")}
                    className="h-9 px-3.5 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Open Today
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBannerDismissed(true);
                    localStorage.setItem("hactiq_home_banner_dismissed", "true");
                  }}
                  className="absolute top-3 right-3 p-1 rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-card transition-colors cursor-pointer"
                  aria-label="Dismiss banner"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Main Bordered Focus Canvas */}
            <section className="dub-card overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#ea580c]" />
                  <h2 className="text-[14px] font-semibold text-foreground">Today&apos;s goals</h2>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-muted text-muted-foreground tabular-nums">
                    {completedToday}/{todayGoals.length}
                  </span>
                </div>
                <Link
                  to="/today"
                  className="text-[12px] font-medium text-[#2563eb] hover:underline"
                >
                  View all
                </Link>
              </div>

              {/* Quick inline add bar */}
              {!isFriendView && (
                <form
                  onSubmit={handleQuickAddGoal}
                  className="px-4 py-3 border-b border-border bg-muted/40 flex items-center gap-2"
                >
                  <input
                    value={quickGoalTitle}
                    onChange={(e) => setQuickGoalTitle(e.target.value)}
                    placeholder="Add a goal for today..."
                    className="flex-1 h-9 px-3 rounded-[6px] bg-card border border-[#d4d4d4] dark:border-border text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0a0a0a] dark:focus:border-[#2563eb]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-[8px] bg-card hover:bg-muted border border-border text-[13px] font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>
              )}

              {/* Goals list or calm empty state */}
              {todayGoals.length === 0 ? (
                <div className="py-14 px-6 text-center flex flex-col items-center">
                  <div className="w-9 h-9 rounded-[10px] bg-muted border border-border flex items-center justify-center mb-3">
                    <CheckSquare className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <p className="text-[14px] font-medium text-foreground mb-1">
                    No goals scheduled for today
                  </p>
                  <p className="text-[13px] text-muted-foreground max-w-xs">
                    Add your first target above or open templates to load a quick starter routine.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {todayGoals.slice(0, 8).map((goal) => (
                    <div
                      key={goal.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => !isFriendView && toggleGoal(goal.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                            goal.completed
                              ? "bg-[#0a0a0a] border-[#0a0a0a] text-white"
                              : "border-[#d4d4d4] bg-card"
                          }`}
                        >
                          {goal.completed && <Check className="w-3 h-3" strokeWidth={3} />}
                        </span>
                        <span
                          className={`text-[14px] truncate ${
                            goal.completed
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          }`}
                        >
                          {goal.title}
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {goal.category && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                            {goal.category}
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${
                            goal.priority === "high"
                              ? "bg-[#ffedd5] text-[#ea580c] dark:bg-orange-500/15 dark:text-orange-300"
                              : goal.priority === "low"
                              ? "bg-[#dcfce7] text-[#16a34a] dark:bg-green-500/15 dark:text-green-300"
                              : "bg-[#dbeaff] text-[#2563eb] dark:bg-blue-500/15 dark:text-blue-300"
                          }`}
                        >
                          {goal.priority || "medium"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Boards Section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Kanban className="w-4 h-4 text-[#2563eb]" />
                  <h2 className="text-[14px] font-semibold text-foreground">Your boards</h2>
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                    {activeBoards.length}
                  </span>
                </div>
                {!isFriendView && (
                  <button
                    type="button"
                    onClick={() => setShowCreateBoard(true)}
                    className="h-8 px-3 rounded-[8px] bg-card hover:bg-muted border border-border text-[12px] font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New board
                  </button>
                )}
              </div>

              {activeBoards.length === 0 ? (
                <div className="dub-card p-8 text-center">
                  <p className="text-[13px] text-muted-foreground">
                    No Kanban boards yet. Create one to organize multi-step projects.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeBoards.map((board) => {
                    const count = activeTasks.filter((t) => t && t.boardId === board.id).length;
                    return (
                      <div
                        key={board.id}
                        onClick={() => navigate(`/board/${board.id}`)}
                        className="group dub-card p-4 hover:border-[#d4d4d4] hover:bg-muted/30 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: board.color || "#2563eb" }}
                            />
                            <p className="text-[14px] font-medium text-foreground truncate">
                              {board.name}
                            </p>
                          </div>
                          {!isFriendView && (
                            <button
                              type="button"
                              onClick={(e) => handleDeleteBoard(e, board.id, board.name)}
                              className="opacity-0 group-hover:opacity-100 p-1 rounded-[6px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all cursor-pointer"
                              aria-label={`Delete ${board.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                          <span className="truncate">{board.description || "Kanban board"}</span>
                          <span className="font-mono tabular-nums shrink-0 ml-2">
                            {count} {count === 1 ? "task" : "tasks"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Metrics Rail (Wispr Flow layout in Dub light tokens) */}
          <aside className="space-y-4">
            {/* Stacked Key Metrics Card */}
            <div className="dub-card p-4 space-y-4">
              <div className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[22px] font-medium text-foreground tabular-nums">
                    {totalCompleted.toLocaleString()}
                  </span>
                  <span className="text-[13px] text-muted-foreground">goals completed</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[22px] font-medium text-foreground tabular-nums">
                    {activeBoards.length}
                  </span>
                  <span className="text-[13px] text-muted-foreground">active boards</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[22px] font-medium text-foreground tabular-nums">
                    {currentStreak}
                  </span>
                  <span className="text-[13px] text-muted-foreground">day streak</span>
                </div>
              </div>

              <div className="h-px bg-border" />

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#7c3aed]">Weekly rate</span>
                  <span className="font-mono text-foreground tabular-nums">{weeklyRate}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
                    style={{ width: `${weeklyRate}%` }}
                  />
                </div>
                <p className="text-[12px] text-muted-foreground leading-relaxed">
                  {currentStreak >= 3
                    ? `Nice momentum — ${currentStreak} days straight.`
                    : "Complete one small goal today to build your streak."}
                </p>
              </div>

              {!isFriendView && (
                <button
                  type="button"
                  onClick={() => navigate("/today")}
                  className="w-full h-9 rounded-[8px] bg-[#1e40af] hover:bg-[#1e3a8a] text-white text-[13px] font-medium transition-colors cursor-pointer"
                >
                  Open daily planner
                </button>
              )}
            </div>

            {/* Active Habits Card */}
            <div className="dub-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#16a34a]" />
                  <p className="text-[13px] font-semibold text-foreground">Active habits</p>
                </div>
                <Link to="/streak-goals" className="text-[11px] font-medium text-[#2563eb] hover:underline">
                  Manage
                </Link>
              </div>
              {activeHabits.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">
                  No recurring habits yet. Start one to track consistency.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeHabits.slice(0, 4).map((habit) => (
                    <div
                      key={habit.id}
                      className="flex items-center justify-between gap-2 text-[13px]"
                    >
                      <span className="truncate text-foreground">{habit.title}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] shrink-0 capitalize">
                        {habit.frequency}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Checklists Card */}
            <div className="dub-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ListChecks className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <p className="text-[13px] font-semibold text-foreground">Checklists</p>
                </div>
                <Link to="/checklists" className="text-[11px] font-medium text-[#2563eb] hover:underline">
                  View
                </Link>
              </div>
              {activeChecklists.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">
                  Create reusable checklists for recurring workflows.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeChecklists.slice(0, 3).map((cl) => {
                    const done = (cl.items || []).filter((i) => i.done).length;
                    const total = (cl.items || []).length;
                    return (
                      <div
                        key={cl.id}
                        className="flex items-center justify-between gap-2 text-[13px]"
                      >
                        <span className="truncate text-foreground">{cl.title}</span>
                        <span className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                          {done}/{total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Create Board Dialog */}
      <Dialog open={showCreateBoard} onOpenChange={setShowCreateBoard}>
        <DialogContent className="sm:max-w-[420px] border-border bg-card">
          <DialogHeader>
            <DialogTitle className="text-[16px] font-semibold">Create new board</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="board-name">Name</Label>
              <Input
                id="board-name"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                placeholder="Product Roadmap"
                className="border-[#0a0a0a] dark:border-border rounded-[6px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="board-desc">Description</Label>
              <Textarea
                id="board-desc"
                value={newBoardDesc}
                onChange={(e) => setNewBoardDesc(e.target.value)}
                placeholder="Optional context..."
                rows={2}
                className="border-border rounded-[6px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Accent color</Label>
              <div className="flex items-center gap-2">
                {BOARD_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewBoardColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      newBoardColor === c ? "ring-2 ring-offset-2 ring-[#2563eb] scale-105" : ""
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateBoard(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateBoard}
              disabled={!newBoardName.trim()}
              className="bg-[#0a0a0a] hover:bg-[#171717] text-white"
            >
              Create board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
