import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Layout } from "../Layout";
import { useApp, Goal } from "../../store";
import { ChevronLeft, ChevronRight, X, Edit2, CheckCircle2, Circle } from "lucide-react";
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  parseISO
} from "date-fns";
import { toast } from "sonner";
import { EditGoalDialog } from "./EditGoalDialog";
import { PriorityBadge } from "./Shared";

/**
 * Returns point weight based on task priority:
 * High = 3 points, Medium = 2 points, Low = 1 point
 */
export function getPriorityWeight(priority?: string): number {
  const p = (priority || "medium").toLowerCase();
  if (p === "high") return 3;
  if (p === "low") return 1;
  return 2; // medium
}

/**
 * Calculates priority-weighted progress for a list of goals
 */
export function calculateGoalProgress(goals: Goal[]) {
  if (!goals || goals.length === 0) {
    return {
      earnedPoints: 0,
      totalPoints: 0,
      percentage: 0,
      completedCount: 0,
      totalCount: 0
    };
  }

  let totalPoints = 0;
  let earnedPoints = 0;
  let completedCount = 0;

  for (const g of goals) {
    const weight = getPriorityWeight(g.priority);
    totalPoints += weight;
    if (g.completed) {
      earnedPoints += weight;
      completedCount++;
    }
  }

  const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  return {
    earnedPoints,
    totalPoints,
    percentage,
    completedCount,
    totalCount: goals.length
  };
}

/**
 * Generates custom background and border color styles based on progress percentage:
 * - < 50%: Red scale (0% = dark red, 10% = light dark red -> moving to soft red at 49%)
 * - >= 50%: Green scale (50% = light green -> moving to 100% = darkest/deepest green)
 */
export function getCalendarDayStyle(percentage: number, hasGoals: boolean): React.CSSProperties {
  if (!hasGoals) return {};

  if (percentage < 50) {
    // Red scale: 0% is darkest red (highest opacity), 49% is lighter red
    const intensity = Math.max(0, Math.min(1, (50 - percentage) / 50));
    // At 0%: bgAlpha ~ 0.48 (dark red), at 49%: bgAlpha ~ 0.12 (soft red)
    const bgAlpha = (0.12 + intensity * 0.36).toFixed(3);
    const borderAlpha = (0.2 + intensity * 0.4).toFixed(3);

    return {
      backgroundColor: `rgba(220, 38, 38, ${bgAlpha})`,
      borderColor: `rgba(239, 68, 68, ${borderAlpha})`
    };
  } else {
    // Green scale: 50% is light green, 100% is darkest/richest green
    const intensity = Math.max(0, Math.min(1, (percentage - 50) / 50));
    // At 50%: bgAlpha ~ 0.13 (light green), at 100%: bgAlpha ~ 0.53 (darkest green)
    const bgAlpha = (0.13 + intensity * 0.40).toFixed(3);
    const borderAlpha = (0.22 + intensity * 0.42).toFixed(3);

    return {
      backgroundColor: `rgba(16, 185, 129, ${bgAlpha})`,
      borderColor: `rgba(16, 185, 129, ${borderAlpha})`
    };
  }
}

export function CalendarView() {
  const { goals, dailyMetadata, customConfig, toggleGoal } = useApp();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const thirteenMonthsAgo = subMonths(new Date(), 13);
  const minMonthDate = startOfMonth(thirteenMonthsAgo);
  const isAtMinMonth = startOfMonth(currentDate) <= minMonthDate;

  const prevMonth = () => {
    if (isAtMinMonth) {
      toast.info("Data is only retained and visible for the last 13 months.");
      return;
    }
    setCurrentDate(subMonths(currentDate, 1));
  };
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const goToToday = () => setCurrentDate(new Date());

  const handleEditGoalClick = (g: Goal) => {
    setSelectedDay(null);
    setTimeout(() => {
      setEditingGoal(g);
    }, 150);
  };

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const calendarDays = eachDayOfInterval({
    start: startDate,
    end: endDate
  });

  const getDayGoals = (date: Date) => {
    const dStr = format(date, "yyyy-MM-dd");
    return goals.filter(g => g.date === dStr);
  };

  const dayMeta = selectedDay ? dailyMetadata[selectedDay] : null;
  const dayGoals = selectedDay ? goals.filter(g => g.date === selectedDay) : [];
  const modalProgress = calculateGoalProgress(dayGoals);

  return (
    <Layout title="Goal Calendar">
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* Header Controls */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground">Goal Calendar</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Priority-weighted completion map across all tracked daily goals.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={prevMonth}
              disabled={isAtMinMonth}
              className={`p-2 rounded-full transition ${
                isAtMinMonth ? "opacity-30 cursor-not-allowed" : "hover:bg-accent cursor-pointer"
              }`}
              title={isAtMinMonth ? "13-month data retention limit reached" : "Previous Month"}
            >
              <ChevronLeft size={20} />
            </button>
            <h2 className="text-xl font-bold w-48 text-center">{format(currentDate, "MMMM yyyy")}</h2>
            <button
              onClick={nextMonth}
              className="p-2 hover:bg-accent rounded-full transition cursor-pointer"
              title="Next Month"
            >
              <ChevronRight size={20} />
            </button>
            <button
              onClick={goToToday}
              className="ml-4 bg-secondary hover:bg-secondary/80 text-secondary-foreground font-semibold py-1.5 px-4 rounded-lg transition text-sm cursor-pointer"
            >
              Today
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
          <div className="grid grid-cols-7 bg-accent/50 border-b border-border">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
              <div
                key={day}
                className="py-3 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.substring(0, 1)}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {calendarDays.map((day, idx) => {
              const dStr = format(day, "yyyy-MM-dd");
              const dGoals = getDayGoals(day);
              const isCurrentMonth = isSameMonth(day, monthStart);
              const isDayToday = isToday(day);

              const progress = calculateGoalProgress(dGoals);
              const dayStyle = getCalendarDayStyle(progress.percentage, dGoals.length > 0);

              return (
                <div
                  key={idx}
                  onClick={() => setSelectedDay(dStr)}
                  style={dayStyle}
                  className={`h-16 sm:h-32 border-r border-b border-border p-1.5 sm:p-2 cursor-pointer hover:brightness-110 transition relative ${
                    !isCurrentMonth ? "opacity-30" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs sm:text-sm font-bold w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full ${
                        isDayToday
                          ? "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/40"
                          : "text-foreground"
                      }`}
                    >
                      {format(day, "d")}
                    </span>

                    {dGoals.length > 0 && (
                      <span
                        className={`text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          progress.percentage >= 50
                            ? "text-emerald-300 bg-emerald-950/70 border border-emerald-500/30"
                            : "text-red-300 bg-red-950/70 border border-red-500/30"
                        }`}
                      >
                        {progress.percentage}%
                      </span>
                    )}
                  </div>

                  {dGoals.length > 0 && (
                    <div className="mt-1 sm:mt-2 text-[9px] sm:text-[10px] font-medium text-muted-foreground hidden sm:flex items-center justify-between">
                      <span>{dGoals.length} Goals</span>
                      <span className="opacity-80 font-mono text-[9px]">
                        {progress.earnedPoints}/{progress.totalPoints} pts
                      </span>
                    </div>
                  )}

                  <div className="mt-1 flex gap-0.5 flex-wrap">
                    {dGoals.map(g => (
                      <div
                        key={g.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          g.completed ? "bg-emerald-500" : "bg-red-500"
                        }`}
                        title={`${g.title} (${g.priority || "medium"} priority - ${getPriorityWeight(
                          g.priority
                        )} pts): ${g.completed ? "Completed" : "Pending"}`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Legend: Shading Scale & Priority Weights */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-card/60 text-xs text-muted-foreground shadow-xs">
          {/* Priority Weights */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-foreground">Priority Weights:</span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-red-500/10 text-red-500 font-semibold border border-red-500/20">
              High (3 pts)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-500 font-semibold border border-amber-500/20">
              Medium (2 pts)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-semibold border border-blue-500/20">
              Low (1 pt)
            </span>
          </div>

          {/* Shading Scale */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground mr-1">Completion Shading:</span>
            <span className="flex items-center gap-1" title="0% Completed (Dark Red)">
              <span
                className="w-3.5 h-3.5 rounded border border-red-700"
                style={{ backgroundColor: "rgba(220, 38, 38, 0.48)" }}
              />
              <span className="text-[11px]">0% (Dark Red)</span>
            </span>
            <span className="opacity-40">➔</span>
            <span className="flex items-center gap-1" title="&lt;50% Completed (Light Red)">
              <span
                className="w-3.5 h-3.5 rounded border border-red-500/40"
                style={{ backgroundColor: "rgba(220, 38, 38, 0.16)" }}
              />
              <span className="text-[11px]">&lt;50%</span>
            </span>
            <span className="opacity-40">|</span>
            <span className="flex items-center gap-1" title="50% Completed (Light Green)">
              <span
                className="w-3.5 h-3.5 rounded border border-emerald-500/40"
                style={{ backgroundColor: "rgba(16, 185, 129, 0.14)" }}
              />
              <span className="text-[11px]">50% (Light Green)</span>
            </span>
            <span className="opacity-40">➔</span>
            <span className="flex items-center gap-1" title="100% Completed (Darkest Green)">
              <span
                className="w-3.5 h-3.5 rounded border border-emerald-500"
                style={{ backgroundColor: "rgba(16, 185, 129, 0.53)" }}
              />
              <span className="text-[11px]">100% (Dark Green)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Day Details Modal */}
      {selectedDay &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setSelectedDay(null)}
          >
            <div
              className="bg-card rounded-xl shadow-2xl max-w-lg w-full p-6 border border-border"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold">
                    {format(parseISO(selectedDay), "EEEE, MMMM do")}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Day summary and goal completion metrics
                  </p>
                </div>
                <button
                  onClick={() => setSelectedDay(null)}
                  className="text-muted-foreground hover:text-foreground transition cursor-pointer p-1"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="bg-accent/40 p-4 rounded-xl mb-6 flex justify-between border border-border/60">
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">Mood</span>
                  <div className="font-semibold text-sm mt-0.5">{dayMeta?.mood || "N/A"}</div>
                </div>
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">Energy</span>
                  <div className="font-semibold text-sm mt-0.5">{dayMeta?.energy || "N/A"}</div>
                </div>
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">
                    Weighted Score
                  </span>
                  <div
                    className={`font-bold text-sm mt-0.5 ${
                      modalProgress.percentage >= 50 ? "text-emerald-500" : "text-red-500"
                    }`}
                  >
                    {modalProgress.percentage}% ({modalProgress.earnedPoints}/
                    {modalProgress.totalPoints} pts)
                  </div>
                </div>
              </div>

              <div className="space-y-3 mb-6 max-h-[300px] overflow-y-auto pr-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-xs text-muted-foreground uppercase tracking-wider">
                    Goals ({dayGoals.length})
                  </h3>
                  <span className="text-[11px] text-muted-foreground">
                    {modalProgress.completedCount} completed
                  </span>
                </div>
                {dayGoals.length === 0 ? (
                  <p className="text-muted-foreground italic text-sm">No goals logged for this day.</p>
                ) : (
                  dayGoals.map(g => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between p-2.5 border border-border rounded-lg bg-background group hover:border-primary/30 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 mr-2">
                        <button
                          onClick={() => toggleGoal(g.id)}
                          className="text-primary hover:scale-110 transition shrink-0 cursor-pointer"
                          title={g.completed ? "Mark incomplete" : "Mark complete"}
                        >
                          {g.completed ? (
                            <CheckCircle2 size={18} className="text-emerald-500" />
                          ) : (
                            <Circle
                              size={18}
                              className="text-muted-foreground hover:text-foreground"
                            />
                          )}
                        </button>
                        <span
                          className={`truncate text-sm ${
                            g.completed ? "line-through text-muted-foreground" : "font-medium"
                          }`}
                        >
                          {g.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-muted text-foreground border border-border"
                          title={`Priority: ${g.priority || "medium"} (${getPriorityWeight(
                            g.priority
                          )} points)`}
                        >
                          +{getPriorityWeight(g.priority)} pts
                        </span>
                        <PriorityBadge priorityId={g.priority} customConfig={customConfig} />
                        <button
                          onClick={() => handleEditGoalClick(g)}
                          className="p-1.5 text-muted-foreground hover:bg-accent rounded-md md:opacity-0 md:group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-4 border-t border-border">
                <button
                  onClick={() => setSelectedDay(null)}
                  className="w-full bg-primary text-primary-foreground font-bold py-2.5 rounded-lg transition hover:bg-primary/90 cursor-pointer text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      <EditGoalDialog
        goal={editingGoal}
        open={!!editingGoal}
        onOpenChange={open => !open && setEditingGoal(null)}
      />
    </Layout>
  );
}
