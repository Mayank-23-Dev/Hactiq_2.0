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
    <Layout title="Calendar">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-7 space-y-6">
        {/* Header Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display-heading text-[28px] leading-[1.15] text-foreground">
              Calendar
            </h1>
            <p className="text-[13px] text-muted-foreground mt-1">
              Daily goal completion map across the last 13 months.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center h-8 rounded-[8px] border border-border bg-card overflow-hidden">
              <button
                type="button"
                onClick={prevMonth}
                disabled={isAtMinMonth}
                className={`h-full px-2.5 border-r border-border transition-colors ${
                  isAtMinMonth ? "opacity-30 cursor-not-allowed" : "text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                }`}
                title={isAtMinMonth ? "13-month data retention limit reached" : "Previous month"}
              >
                <ChevronLeft size={14} strokeWidth={1.6} />
              </button>
              <span className="px-4 text-[12px] font-mono font-medium text-foreground min-w-[140px] text-center">
                {format(currentDate, "MMMM yyyy")}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="h-full px-2.5 border-l border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Next month"
              >
                <ChevronRight size={14} strokeWidth={1.6} />
              </button>
            </div>
            <button
              type="button"
              onClick={goToToday}
              className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Today
            </button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="dub-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border bg-muted/30">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
              <div
                key={day}
                className="py-2.5 text-center text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider"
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

              let cellTint = "";
              if (dGoals.length > 0) {
                if (progress.percentage >= 80) cellTint = "bg-[#16a34a]/[0.14]";
                else if (progress.percentage >= 50) cellTint = "bg-[#16a34a]/[0.07]";
                else cellTint = "bg-[#ef4444]/[0.07]";
              }

              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setSelectedDay(dStr)}
                  className={`h-16 sm:h-24 text-left border-r border-b border-border [&:nth-child(7n)]:border-r-0 p-2 sm:p-2.5 cursor-pointer hover:bg-muted/40 transition-colors flex flex-col justify-between ${cellTint} ${
                    !isCurrentMonth ? "opacity-30" : ""
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-[12px] font-mono tabular-nums w-6 h-6 flex items-center justify-center rounded-full ${
                        isDayToday
                          ? "bg-[#2563eb] text-white font-medium"
                          : "text-foreground"
                      }`}
                    >
                      {format(day, "d")}
                    </span>

                    {dGoals.length > 0 && (
                      <span
                        className={`text-[10px] font-mono tabular-nums ${
                          progress.percentage >= 50 ? "text-[#16a34a]" : "text-muted-foreground"
                        }`}
                      >
                        {progress.percentage}%
                      </span>
                    )}
                  </div>

                  {dGoals.length > 0 && (
                    <div className="hidden sm:flex items-center justify-between w-full">
                      <div className="flex gap-1 flex-wrap">
                        {dGoals.slice(0, 6).map(g => (
                          <span
                            key={g.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              g.completed ? "bg-[#16a34a]" : "bg-muted-foreground/40"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                        {progress.completedCount}/{dGoals.length}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet inline legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground px-0.5">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#16a34a]" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-muted-foreground/40" /> Pending
            </span>
          </div>
          <span className="font-mono">Weighted: High 3pt · Medium 2pt · Low 1pt</span>
        </div>
      </div>

      {/* Day Details Modal */}
      {selectedDay &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100] flex items-center justify-center p-4"
            onClick={() => setSelectedDay(null)}
          >
            <div
              className="dub-card shadow-2xl max-w-md w-full overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-medium text-foreground">
                    {format(parseISO(selectedDay), "EEEE, MMMM d")}
                  </h2>
                  <p className="text-[12px] font-mono text-muted-foreground mt-0.5">
                    {dayGoals.length === 0
                      ? "No goals logged"
                      : `${modalProgress.completedCount}/${dayGoals.length} done · ${modalProgress.percentage}%`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="p-1.5 rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <X size={16} strokeWidth={1.6} />
                </button>
              </div>

              <div className="max-h-[320px] overflow-y-auto divide-y divide-border">
                {dayGoals.length === 0 ? (
                  <p className="text-[13px] text-muted-foreground py-10 text-center">
                    No goals logged for this day.
                  </p>
                ) : (
                  dayGoals.map(g => (
                    <div
                      key={g.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 group hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleGoal(g.id)}
                          className="shrink-0 cursor-pointer"
                          title={g.completed ? "Mark incomplete" : "Mark complete"}
                        >
                          {g.completed ? (
                            <CheckCircle2 size={16} className="text-[#16a34a]" strokeWidth={1.7} />
                          ) : (
                            <Circle
                              size={16}
                              className="text-muted-foreground hover:text-foreground"
                              strokeWidth={1.6}
                            />
                          )}
                        </button>
                        <span
                          className={`truncate text-[13px] ${
                            g.completed ? "line-through text-muted-foreground" : "text-foreground"
                          }`}
                        >
                          {g.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <PriorityBadge priorityId={g.priority} customConfig={customConfig} />
                        <button
                          type="button"
                          onClick={() => handleEditGoalClick(g)}
                          className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded-[6px] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit2 size={13} strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-5 py-3 border-t border-border flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="h-8 px-4 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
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
