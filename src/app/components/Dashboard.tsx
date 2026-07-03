// src/app/components/Dashboard.tsx
import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, Link } from "react-router";
import { 
  Plus, MoreHorizontal, Calendar, CheckSquare, Trash2, X, 
  Flame, ListChecks, CheckCircle, Circle, Repeat, Sparkles 
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../store";
import { Layout } from "./Layout";
import { subDays, format } from "date-fns";
import { calculateCurrentStreak } from "../../lib/stats-helper";

const COLORS = [
  "#5B4BFF", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ef4444", "#14b8a6",
];

function hexToRgb(hex: string): string {
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const num = parseInt(c, 16);
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export function Dashboard() {
  const { 
    boards, columns, tasks, createBoard, deleteBoard, 
    userProfile, isLoadingData, goals, streakGoals, checklists, dailyMetadata, customConfig 
  } = useApp();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newColor, setNewColor] = useState(COLORS[0]);

  const handleCreate = () => {
    if (!newName.trim()) return;
    createBoard(newName.trim(), newDesc.trim(), newColor);
    toast.success(`Board "${newName}" created`);
    setNewName("");
    setNewDesc("");
    setNewColor(COLORS[0]);
    setShowCreate(false);
  };

  const handleDelete = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    deleteBoard(id);
    toast.success(`Board "${name}" deleted`);
  };

  const getTaskCount = (boardId: string) => tasks.filter(t => t.boardId === boardId).length;

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return "Good morning";
    if (hr < 17) return "Good afternoon";
    return "Good evening";
  };

  // --- STATS CALCULATIONS ---
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todayGoals = (goals || []).filter(g => g.date === todayStr);
  const totalTasksCount = todayGoals.length;
  const completedTasksCount = todayGoals.filter(g => g.completed).length;
  const taskProgressPercentage = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
  const displayTasks = todayGoals.slice(0, 3);

  const activeHabits = (streakGoals || []).filter(s => s.active);
  
  const getHabitProgress = (habitId: string) => {
    const habitGoals = (goals || []).filter(g => g.streakId === habitId);
    const completed = habitGoals.filter(g => g.completed).length;
    const total = habitGoals.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  };

  const getLast7DaysHabitStatus = (habitId: string) => {
    const status = [];
    const habit = streakGoals.find(sg => sg.id === habitId);
    if (!habit) return [];
    
    for (let i = 6; i >= 0; i--) {
      const d = subDays(new Date(), i);
      const dStr = format(d, "yyyy-MM-dd");
      const dayLabel = format(d, "EEEEE");
      
      const dayOfWeek = d.getDay();
      let scheduled = false;
      if (habit.frequency === "daily") scheduled = true;
      else if (habit.frequency === "weekdays") scheduled = dayOfWeek >= 1 && dayOfWeek <= 5;
      else if (habit.frequency === "weekends") scheduled = dayOfWeek === 0 || dayOfWeek === 6;
      else if (habit.frequency === "custom" && habit.customDays) scheduled = habit.customDays.includes(dayOfWeek);
      
      const dayGoal = (goals || []).find(g => g.streakId === habitId && g.date === dStr);
      const completed = dayGoal ? dayGoal.completed : false;
      
      status.push({
        dayLabel,
        scheduled: scheduled || !!dayGoal,
        completed
      });
    }
    return status;
  };

  const currentStreak = calculateCurrentStreak(goals || []);

  const last7DaysLimit = format(subDays(new Date(), 7), "yyyy-MM-dd");
  const last7DaysGoals = (goals || []).filter(g => g.date && g.date >= last7DaysLimit);
  const completedLast7 = last7DaysGoals.filter(g => g.completed).length;
  const weeklyCompletionRate = last7DaysGoals.length > 0 ? Math.round((completedLast7 / last7DaysGoals.length) * 100) : 0;

  const topCategoryName = (() => {
    const categoryCounts: Record<string, number> = {};
    (goals || []).filter(g => g.completed && g.category).forEach(g => {
      categoryCounts[g.category] = (categoryCounts[g.category] || 0) + 1;
    });
    let topCat = "None";
    let maxCount = 0;
    Object.keys(categoryCounts).forEach(cat => {
      if (categoryCounts[cat] > maxCount) {
        maxCount = categoryCounts[cat];
        topCat = cat;
      }
    });
    return topCat;
  })();

  const coachingAdvice = (() => {
    if (currentStreak >= 3) {
      return `Excellent job! You are on a ${currentStreak}-day streak. Keep your momentum going!`;
    }
    if (weeklyCompletionRate > 80) {
      return `You completed ${weeklyCompletionRate}% of your goals this week. Try scheduling a high-priority session tomorrow.`;
    }
    if (todayGoals.length > 0 && completedTasksCount === todayGoals.length) {
      return "100% of today's targets achieved! Take some time to reflect and review.";
    }
    return "Consistency is key. Start tomorrow with a quick win (low priority) to build immediate focus.";
  })();

  const sortedChecklists = [...(checklists || [])]
    .sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""))
    .slice(0, 3);

  return (
    <Layout title="Dashboard">
      <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
        {/* Welcome Block / Premium Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-primary/10 bg-linear-to-r from-primary/10 via-accent/5 to-card p-6 md:p-8 shadow-2xl backdrop-blur-md">
          {/* Subtle glowing backgrounds */}
          <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-accent/20 blur-3xl" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                Productivity Hub
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">
                {getGreeting()}, <span className="bg-linear-to-r from-primary to-accent bg-clip-text text-transparent">{userProfile?.name || "Dev"}</span>
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Welcome back! You have <span className="text-destructive font-semibold">{tasks.filter(t => t && t.dueDate && t.dueDate <= new Date().toISOString().split("T")[0]).length} overdue tasks</span> across your workspaces. 
                {weeklyCompletionRate > 0 && (
                  <span> You completed <strong className="text-foreground">{weeklyCompletionRate}%</strong> of your tasks this week. Keep up the great work!</span>
                )}
              </p>
              
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-foreground">{(goals || []).filter(g => g && g.completed).length}</span> Goals Done
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-foreground">{(streakGoals || []).filter(s => s && s.active).length}</span> Active Habits
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/30" />
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-foreground">{(checklists || []).length}</span> Checklists
                </div>
              </div>
            </div>

            {/* Quick stats mini-grid */}
            <div className="grid grid-cols-2 gap-3 w-full md:w-auto shrink-0 md:min-w-[280px]">
              <div className="bg-card/45 border border-border/60 backdrop-blur-xs rounded-2xl p-4 flex flex-col justify-between shadow-sm">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Current Streak</span>
                <span className="text-xl font-black text-foreground flex items-baseline gap-1 mt-1">
                  {currentStreak} <span className="text-xs font-semibold text-muted-foreground">days</span>
                </span>
              </div>
              <div className="bg-card/45 border border-border/60 backdrop-blur-xs rounded-2xl p-4 flex flex-col justify-between shadow-sm">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Today's Tasks</span>
                <span className="text-xl font-black text-foreground flex items-baseline gap-1 mt-1">
                  {completedTasksCount}/{totalTasksCount || 0} <span className="text-xs font-semibold text-muted-foreground">done</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Summary Widgets Grid (2 in a row - detailed split view) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Widget 1: Today's Tasks */}
          <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl hover:border-primary/45 hover:shadow-[0_8px_30px_rgba(99,102,241,0.12)] transition-all duration-300 hover:-translate-y-0.5 group/widget flex flex-col justify-between min-h-[300px]">
            <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-3">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary group-hover/widget:bg-primary/20 transition-colors">
                  <CheckSquare size={14} />
                </div>
                Today's Tasks
              </h4>
              <Link to="/today" className="text-[11px] text-primary hover:underline font-semibold">
                View all
              </Link>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 flex-grow min-h-0">
              {/* Left Column: Progress Ring & Stats */}
              <div className="sm:col-span-5 flex flex-col justify-between items-center sm:items-start text-center sm:text-left bg-muted/10 border border-border/30 rounded-2xl p-4">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Today's Progress</span>
                  <h5 className="text-2xl font-black text-foreground">{completedTasksCount}/{totalTasksCount}</h5>
                  <p className="text-[11px] text-muted-foreground">goals completed today</p>
                </div>
                
                {/* Circular indicator simulation */}
                <div className="relative w-20 h-20 my-3 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="40" cy="40" r="32" className="stroke-muted" strokeWidth="6" fill="transparent" />
                    <circle cx="40" cy="40" r="32" className="stroke-primary transition-all duration-500" strokeWidth="6" fill="transparent"
                      strokeDasharray={`${2 * Math.PI * 32}`}
                      strokeDashoffset={`${2 * Math.PI * 32 * (1 - taskProgressPercentage / 100)}`}
                    />
                  </svg>
                  <span className="absolute text-xs font-black text-foreground">{taskProgressPercentage}%</span>
                </div>

                <div className="text-[10px] text-muted-foreground/80 font-medium">
                  {totalTasksCount - completedTasksCount} goals remaining
                </div>
              </div>

              {/* Right Column: Scrollable Goals List */}
              <div className="sm:col-span-7 flex flex-col justify-between min-h-0 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-2">Today's Focus List</span>
                <div className="flex-grow overflow-y-auto pr-1 space-y-2.5 max-h-[180px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {todayGoals.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic py-10 text-center">No goals set for today yet.</div>
                  ) : (
                    todayGoals.map(goal => {
                      const catConfig = customConfig?.categories?.find(c => c && c.id && c.id.toLowerCase() === goal.category?.toLowerCase());
                      const catName = catConfig?.name || goal.category;
                      return (
                        <div key={goal.id} className="flex items-center justify-between p-2.5 rounded-xl border border-border/40 bg-background/45 hover:bg-background/80 transition duration-150 gap-3 min-w-0">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <button
                              onClick={() => toast.info("Toggle status in the Today's Tasks briefing view.")}
                              className="text-primary hover:scale-110 transition shrink-0"
                            >
                              {goal.completed ? <CheckCircle size={16} className="fill-primary/10" /> : <Circle size={16} />}
                            </button>
                            <div className="flex flex-col min-w-0">
                              <span className={`text-xs text-foreground truncate font-semibold ${goal.completed ? "line-through opacity-50" : ""}`}>
                                {goal.title}
                              </span>
                              {catName && (
                                <span className="text-[9px] text-muted-foreground/80 font-bold uppercase tracking-wider mt-0.5">
                                  {catName}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="text-[9px] px-2 py-0.5 rounded-md font-bold uppercase bg-primary/15 text-primary tracking-wider shrink-0">{goal.priority}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Widget 2: Habit Streaks */}
          <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl hover:border-orange-500/45 hover:shadow-[0_8px_30px_rgba(249,115,22,0.12)] transition-all duration-300 hover:-translate-y-0.5 group/widget flex flex-col justify-between min-h-[300px]">
            <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-3">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-orange-500/10 text-orange-500 group-hover/widget:bg-orange-500/20 transition-colors">
                  <Flame size={14} />
                </div>
                Habit Streaks
              </h4>
              <Link to="/streak-goals" className="text-[11px] text-primary hover:underline font-semibold">
                View all
              </Link>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 flex-grow min-h-0">
              {/* Left Column: Streaks Stats */}
              <div className="sm:col-span-5 flex flex-col justify-between bg-muted/10 border border-border/30 rounded-2xl p-4">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Habit Status</span>
                  <h5 className="text-2xl font-black text-orange-500 flex items-baseline gap-1">
                    {activeHabits.length} <span className="text-xs font-semibold text-muted-foreground">active</span>
                  </h5>
                  <p className="text-[11px] text-muted-foreground">habits tracked weekly</p>
                </div>
                
                <div className="p-3 bg-orange-500/5 border border-orange-500/10 rounded-xl text-[10px] text-muted-foreground/90 mt-3 leading-relaxed">
                  Consistency builds long-term success. Keep your checkmarks green!
                </div>
              </div>

              {/* Right Column: Detailed Habits List */}
              <div className="sm:col-span-7 flex flex-col justify-between min-h-0 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-2">Habit Progress & Visualizer</span>
                <div className="flex-grow overflow-y-auto pr-1 space-y-3.5 max-h-[180px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {activeHabits.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic py-10 text-center">No active habits tracking yet.</div>
                  ) : (
                    activeHabits.slice(0, 2).map(habit => {
                      const { percentage } = getHabitProgress(habit.id);
                      return (
                        <div key={habit.id} className="space-y-2 border-b border-border/10 pb-2.5 last:border-0 last:pb-0">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-foreground truncate max-w-[150px]">{habit.title}</span>
                            <span className="text-muted-foreground text-[10px] font-bold">{percentage}%</span>
                          </div>
                          
                          {/* Weekday Visualizer */}
                          <div className="flex gap-1 justify-between pt-1">
                            {getLast7DaysHabitStatus(habit.id).map((day, idx) => (
                              <div key={idx} className="flex flex-col items-center gap-0.5">
                                <span className="text-[8px] text-muted-foreground/60 font-bold uppercase">{day.dayLabel}</span>
                                <div 
                                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[7px] font-black transition-all ${
                                    day.scheduled 
                                      ? day.completed 
                                        ? "bg-orange-500 text-white shadow-sm" 
                                        : "bg-muted border border-orange-500/20 text-muted-foreground/40" 
                                      : "bg-muted/10 text-muted-foreground/20"
                                  }`}
                                  title={day.scheduled ? (day.completed ? "Completed" : "Not Completed") : "Not Scheduled"}
                                >
                                  {day.completed && "✓"}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Widget 3: Quick Insights */}
          <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl hover:border-violet-500/45 hover:shadow-[0_8px_30px_rgba(139,92,246,0.12)] transition-all duration-300 hover:-translate-y-0.5 group/widget flex flex-col justify-between min-h-[300px]">
            <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-3">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-violet-500/10 text-violet-500 group-hover/widget:bg-violet-500/20 transition-colors">
                  <Sparkles size={14} />
                </div>
                Quick Insights
              </h4>
              <Link to="/stats" className="text-[11px] text-primary hover:underline font-semibold">
                View all
              </Link>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 flex-grow min-h-0">
              {/* Left Column: Insights Stats Table */}
              <div className="sm:col-span-5 flex flex-col justify-between bg-muted/10 border border-border/30 rounded-2xl p-4">
                <div className="space-y-3 py-1">
                  <div className="flex justify-between items-center border-b border-border/10 pb-1.5">
                    <span className="text-xs text-muted-foreground">Current Streak</span>
                    <span className="text-xs font-bold text-foreground flex items-center gap-1">
                      <Flame size={13} className="text-orange-500 fill-orange-500/10 animate-pulse" /> {currentStreak} days
                    </span>
                  </div>
                  <div className="flex justify-between items-center border-b border-border/10 pb-1.5">
                    <span className="text-xs text-muted-foreground">7-Day Rate</span>
                    <span className="text-xs font-bold text-foreground">{weeklyCompletionRate}%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-muted-foreground">Top Category</span>
                    <span className="text-xs font-bold text-primary truncate max-w-[100px]" title={topCategoryName}>
                      {topCategoryName}
                    </span>
                  </div>
                </div>
                
                <div className="text-[10px] text-muted-foreground/80 pt-2 border-t border-border/20">
                  Updated: Just now
                </div>
              </div>

              {/* Right Column: AI Coach advice */}
              <div className="sm:col-span-7 flex flex-col justify-between min-h-0 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-2">AI Coach Advice</span>
                <div className="flex-grow p-4 bg-violet-500/5 border border-violet-500/10 rounded-2xl text-xs text-muted-foreground leading-relaxed flex gap-3 items-start h-full min-w-0">
                  <Sparkles size={16} className="text-violet-400 shrink-0 mt-0.5 animate-pulse" />
                  <div className="space-y-1 min-w-0">
                    <span className="font-bold text-foreground block text-[10px] uppercase tracking-wider">Coach Suggestion</span>
                    <p className="leading-relaxed font-medium">{coachingAdvice}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Widget 4: Checklists */}
          <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl flex flex-col justify-between min-h-[300px] hover:border-emerald-500/45 hover:shadow-[0_8px_30px_rgba(16,185,129,0.12)] transition-all duration-300 hover:-translate-y-0.5 group/widget flex flex-col justify-between min-h-[300px]">
            <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-3">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 group-hover/widget:bg-emerald-500/20 transition-colors">
                  <ListChecks size={14} />
                </div>
                Checklists
              </h4>
              <Link to="/checklists" className="text-[11px] text-primary hover:underline font-semibold">
                View all
              </Link>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 flex-grow min-h-0">
              {/* Left Column: Checklists Summary */}
              <div className="sm:col-span-5 flex flex-col justify-between bg-muted/10 border border-border/30 rounded-2xl p-4">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Overview</span>
                  <h5 className="text-2xl font-black text-emerald-500 flex items-baseline gap-1">
                    {sortedChecklists.length} <span className="text-xs font-semibold text-muted-foreground">active</span>
                  </h5>
                  <p className="text-[11px] text-muted-foreground">checklists scheduled</p>
                </div>
                
                <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl text-[10px] text-muted-foreground mt-3 leading-relaxed">
                  Break goals down into concrete lists to maintain workflow velocity.
                </div>
              </div>

              {/* Right Column: Checklists Itemized preview */}
              <div className="sm:col-span-7 flex flex-col justify-between min-h-0 min-w-0">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-2">Checklists & Item Previews</span>
                <div className="flex-grow overflow-y-auto pr-1 space-y-3.5 max-h-[180px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {sortedChecklists.length === 0 ? (
                    <div className="text-xs text-muted-foreground italic py-10 text-center">No checklists found.</div>
                  ) : (
                    sortedChecklists.map(c => {
                      const completed = (c.items || []).filter(item => item && item.done).length;
                      const total = (c.items || []).filter(Boolean).length;
                      const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
                      const previewItems = (c.items || []).slice(0, 2);
                      
                      return (
                        <div key={c.id} className="space-y-2 border-b border-border/10 pb-2.5 last:border-0 last:pb-0">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-foreground truncate max-w-[150px]">{c.title}</span>
                            <span className="text-muted-foreground text-[10px] font-bold">{progress}%</span>
                          </div>
                          
                          <div className="flex justify-between items-center text-[10px] text-muted-foreground">
                            <span className="flex items-center gap-1"><Calendar size={11} className="shrink-0 text-emerald-500" /> {c.dueDate}</span>
                            <span>{completed}/{total} done</span>
                          </div>

                          {/* Checklist Items Preview List */}
                          {previewItems.length > 0 && (
                            <div className="space-y-1.5 pl-1.5 pt-1 border-t border-border/5 mt-1.5">
                              {previewItems.map(item => (
                                <div key={item.id} className="flex items-center gap-2 text-[10px] text-muted-foreground min-w-0">
                                  <span className={`w-3 h-3 rounded flex items-center justify-center text-[8px] border transition shrink-0 ${
                                    item.done 
                                      ? "bg-emerald-500 border-emerald-600 text-white" 
                                      : "border-border bg-background"
                                  }`}>
                                    {item.done && "✓"}
                                  </span>
                                  <span className={`truncate ${item.done ? "line-through opacity-50 font-normal" : "font-medium text-foreground/80"}`}>{item.text}</span>
                                </div>
                              ))}
                              {(c.items || []).length > 2 && (
                                <div className="text-[9px] text-muted-foreground/60 italic pl-5">
                                  +{((c.items || []).length - 2)} more items
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Your Boards Section (Detailed 2-in-1 layout) */}
        <div className="space-y-6 border-t border-border/30 pt-8">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-foreground tracking-tight">Your Boards</h3>
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground text-xs font-semibold rounded-lg shadow-sm transition-all cursor-pointer"
            >
              <Plus size={16} /> New Board
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {isLoadingData ? (
              <>
                {[1, 2].map(i => (
                  <div
                    key={i}
                    className="bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 min-h-[220px] shadow-xl animate-pulse"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 h-full">
                      <div className="sm:col-span-5 flex flex-col justify-between h-full min-h-[160px]">
                        <div className="space-y-3">
                          <div className="h-5 bg-muted rounded w-2/3" />
                          <div className="h-4 bg-muted rounded w-5/6" />
                        </div>
                        <div className="space-y-3 mt-4">
                          <div className="h-2 bg-muted rounded w-full" />
                          <div className="h-3 bg-muted rounded w-1/3" />
                        </div>
                      </div>
                      <div className="sm:col-span-7 sm:border-l border-border/40 sm:pl-5 space-y-4">
                        <div className="h-3 bg-muted rounded w-1/4" />
                        <div className="space-y-2">
                          <div className="h-8 bg-muted rounded w-full" />
                          <div className="h-8 bg-muted rounded w-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <>
                {boards.map(board => {
                  const count = getTaskCount(board.id);
                  const boardCols = columns.filter(c => c.boardId === board.id);
                  const done = tasks.filter(t => t.boardId === board.id && boardCols.find(c => c.id === t.columnId)?.title === "Done").length;
                  const rgbColor = hexToRgb(board.color || "#5B4BFF");
                  
                  // Columns statistics
                  const colStats = boardCols.map(col => {
                    const colTasks = tasks.filter(t => t.boardId === board.id && t.columnId === col.id);
                    return { name: col.title, count: colTasks.length };
                  });

                  // Active tasks list (up to 3)
                  const boardTasks = tasks.filter(t => t.boardId === board.id).slice(0, 3);
                  
                  return (
                    <div
                      key={board.id}
                      onClick={() => navigate(`/board/${board.id}`)}
                      style={{ 
                        "--board-color": board.color || "#5B4BFF", 
                        "--board-color-rgb": rgbColor 
                      } as React.CSSProperties}
                      className="group relative bg-card/70 border border-border backdrop-blur-md rounded-2xl p-6 cursor-pointer hover:-translate-y-1 hover:border-[var(--board-color)] hover:shadow-[0_10px_30px_rgba(var(--board-color-rgb),0.12)] transition-all duration-300 shadow-xl"
                    >
                      {/* Top line with Accent color */}
                      <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-2xl bg-[var(--board-color)]" />

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 mt-2 h-full">
                        {/* Left Column (sm:col-span-5) */}
                        <div className="sm:col-span-5 flex flex-col justify-between h-full min-h-[160px] min-w-0">
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-base font-extrabold text-foreground tracking-tight group-hover:text-primary transition-colors leading-snug truncate">
                                {board.name}
                              </h4>
                              <button
                                onClick={(e) => handleDelete(e, board.id, board.name)}
                                className="md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all cursor-pointer shrink-0"
                                title="Delete Board"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                              {board.description || "No description provided."}
                            </p>
                          </div>

                          <div className="space-y-3 mt-4">
                            {count > 0 ? (
                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[10px] text-muted-foreground font-semibold">
                                  <span>Overall Progress</span>
                                  <span>{Math.round((done / count) * 100)}%</span>
                                </div>
                                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div className="h-full rounded-full transition-all bg-[var(--board-color)]" style={{ width: `${(done / count) * 100}%` }} />
                                </div>
                                <p className="text-[9px] text-muted-foreground font-medium">
                                  {done}/{count} completed
                                </p>
                              </div>
                            ) : (
                              <p className="text-[10px] text-muted-foreground italic">No tasks created yet.</p>
                            )}

                            <div className="text-[10px] text-muted-foreground border-t border-border/40 pt-2 flex items-center gap-1.5">
                              <Calendar size={11} /> Modified: {board.lastModified}
                            </div>
                          </div>
                        </div>

                        {/* Right Column (sm:col-span-7) */}
                        <div className="sm:col-span-7 border-t sm:border-t-0 sm:border-l border-border/40 pt-4 sm:pt-0 sm:pl-5 flex flex-col justify-between min-w-0">
                          {/* Column statistics pills */}
                          <div className="space-y-2">
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">Workflow Stages</span>
                            <div className="flex flex-wrap gap-1.5">
                              {colStats.map(stat => (
                                <span key={stat.name} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/60 border border-border/60 text-[9px] font-bold text-foreground">
                                  <span className="w-1 h-1 rounded-full bg-[var(--board-color)] shrink-0" />
                                  {stat.name} ({stat.count})
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Active Tasks list */}
                          <div className="space-y-2 mt-4 flex-grow">
                            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">Active Tasks</span>
                            {boardTasks.length > 0 ? (
                              <div className="space-y-1.5">
                                {boardTasks.map(t => {
                                  const isTaskDone = boardCols.find(c => c.id === t.columnId)?.title === "Done";
                                  return (
                                    <div key={t.id} className="flex items-center justify-between text-xs text-foreground bg-muted/20 hover:bg-muted/40 px-2.5 py-1.5 rounded-xl border border-border/30 transition min-w-0">
                                      <span className={`truncate pr-2 font-semibold ${isTaskDone ? "line-through opacity-50" : ""}`}>{t.title}</span>
                                      <span className="text-[8px] text-muted-foreground bg-background border border-border/40 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider shrink-0 scale-95">
                                        {boardCols.find(c => c.id === t.columnId)?.title || "Column"}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="text-[10px] text-muted-foreground italic h-16 flex items-center justify-center border border-dashed border-border/40 rounded-xl bg-muted/5">
                                No tasks in this board
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Create new board block */}
                <button
                  onClick={() => setShowCreate(true)}
                  className="border border-dashed border-border hover:border-primary/50 hover:bg-accent/50 rounded-2xl p-6 text-muted-foreground hover:text-foreground transition-all duration-200 flex flex-col items-center justify-center gap-3 min-h-[220px] cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-muted border border-border flex items-center justify-center group-hover:border-primary/30 transition-all">
                    <Plus size={18} className="text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <span className="text-xs font-semibold">Create new board</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Create Board Modal */}
      {showCreate && createPortal(
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm" onClick={() => setShowCreate(false)}>
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md p-8 animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-foreground tracking-tight">Create New Board</h3>
              <button onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-accent transition cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground uppercase tracking-wider block">Board name</label>
                <input
                  autoFocus
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleCreate()}
                  placeholder="e.g. Q4 Roadmap"
                  className="w-full px-3.5 py-2.5 bg-muted/40 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground uppercase tracking-wider block">Description <span className="text-muted-foreground font-normal lowercase">(optional)</span></label>
                <textarea
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="What's this board for?"
                  rows={2}
                  className="w-full px-3.5 py-2.5 bg-muted/40 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all resize-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground uppercase tracking-wider block">Color Accent</label>
                <div className="flex gap-2.5 flex-wrap">
                  {COLORS.map(c => (
                    <button
                      key={c}
                      onClick={() => setNewColor(c)}
                      className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${newColor === c ? "scale-110 ring-2 ring-offset-2 ring-offset-hactiq-dark-1 ring-primary" : "hover:scale-105"}`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button onClick={() => setShowCreate(false)} className="flex-1 py-2.5 text-xs font-semibold border border-border hover:bg-accent text-foreground rounded-lg transition-colors cursor-pointer">
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="flex-1 py-2.5 text-xs font-semibold bg-primary hover:bg-primary/95 text-primary-foreground rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Create Board
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Layout>
  );
}
