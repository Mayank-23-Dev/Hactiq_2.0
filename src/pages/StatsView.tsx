// src/pages/StatsView.tsx
import { useState, useMemo, useCallback } from "react";
import { Layout } from "../app/components/Layout";
import { useApp } from "../app/store";
import {
  Flame as Fire,
  CheckCircle,
  ListChecks,
  Bot,
  Sparkles,
  RefreshCw,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  format,
  subDays,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subWeeks,
  addWeeks,
  subMonths,
  addMonths,
  isSameWeek,
  isSameMonth,
  isWithinInterval,
  parseISO,
  isBefore,
  getDaysInMonth
} from "date-fns";
import ReactMarkdown from "react-markdown";

// Subcomponents
import { WeeklyPerformanceChart } from "../app/components/stats/WeeklyPerformanceChart";
import { CategoryBreakdownChart } from "../app/components/stats/CategoryBreakdownChart";
import { ProductivityCharts } from "../app/components/stats/ProductivityCharts";
import { PriorityAndTrendCharts } from "../app/components/stats/PriorityAndTrendCharts";
import { MoodCorrelationChart } from "../app/components/stats/MoodCorrelationChart";
import { StreakAndMilestones } from "../app/components/stats/StreakAndMilestones";
import { DailyActivityHeatmap } from "../app/components/stats/DailyActivityHeatmap";
import { ErrorBoundary } from "../app/components/ErrorBoundary";

// Helper calculations
import {
  calculateCurrentStreak,
  getWeekdayPerformance,
  getHourlyProductivity,
  getPriorityBreakdown,
  getMoodEnergyCorrelation,
  getAverageCompletionTime,
  getGoalTrend,
  getUnfinishedBusiness,
  getMilestones,
  getProjectedStreak,
  getDailyHeatmap
} from "../lib/stats-helper";
import { generateInsights } from "../lib/groq";

type TimeframeType = "week" | "month" | "all";

export default function StatsView() {
  const { goals, dailyMetadata, groqApiKey, aiFeaturesConfig, customConfig } = useApp();
  const [isCoaching, setIsCoaching] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Timeframe and Navigation States
  const [timeframe, setTimeframe] = useState<TimeframeType>("week");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Recalculate/refresh insights simulation
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    const timer = setTimeout(() => {
      setIsRefreshing(false);
      toast.success("Insights and analytics updated successfully");
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Compute date interval based on active timeframe
  const { periodStart, periodEnd, periodLabel, isCurrentPeriod, canGoNext } = useMemo(() => {
    const now = new Date();
    if (timeframe === "week") {
      const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = endOfWeek(selectedDate, { weekStartsOn: 1 });
      const label = `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
      const isCurrent = isSameWeek(selectedDate, now, { weekStartsOn: 1 });
      const canNext = !isCurrent && isBefore(selectedDate, now);
      return { periodStart: start, periodEnd: end, periodLabel: label, isCurrentPeriod: isCurrent, canGoNext: canNext };
    } else if (timeframe === "month") {
      const start = startOfMonth(selectedDate);
      const end = endOfMonth(selectedDate);
      const label = format(selectedDate, "MMMM yyyy");
      const isCurrent = isSameMonth(selectedDate, now);
      const canNext = !isCurrent && isBefore(selectedDate, now);
      return { periodStart: start, periodEnd: end, periodLabel: label, isCurrentPeriod: isCurrent, canGoNext: canNext };
    } else {
      return {
        periodStart: null,
        periodEnd: null,
        periodLabel: "All-Time Overview",
        isCurrentPeriod: true,
        canGoNext: false
      };
    }
  }, [timeframe, selectedDate]);

  // Navigation handlers
  const handlePrev = useCallback(() => {
    if (timeframe === "week") {
      setSelectedDate(prev => subWeeks(prev, 1));
    } else if (timeframe === "month") {
      setSelectedDate(prev => subMonths(prev, 1));
    }
  }, [timeframe]);

  const handleNext = useCallback(() => {
    if (timeframe === "week") {
      setSelectedDate(prev => addWeeks(prev, 1));
    } else if (timeframe === "month") {
      setSelectedDate(prev => addMonths(prev, 1));
    }
  }, [timeframe]);

  const handleResetToCurrent = useCallback(() => {
    setSelectedDate(new Date());
  }, []);

  // Filter goals specifically for the active period
  const periodGoals = useMemo(() => {
    if (!goals || goals.length === 0) return [];
    if (timeframe === "all" || !periodStart || !periodEnd) {
      return goals;
    }

    return goals.filter(g => {
      if (!g.date) return false;
      try {
        const goalDate = parseISO(g.date);
        return isWithinInterval(goalDate, { start: periodStart, end: periodEnd });
      } catch {
        return false;
      }
    });
  }, [goals, timeframe, periodStart, periodEnd]);

  // Summary Metrics
  const currentStreak = useMemo(() => calculateCurrentStreak(goals || []), [goals]);
  const allTimeGoalsSet = useMemo(() => (goals || []).length, [goals]);
  const allTimeCompleted = useMemo(() => (goals || []).filter(g => g.completed).length, [goals]);

  const periodGoalsSet = useMemo(() => periodGoals.length, [periodGoals]);
  const periodCompleted = useMemo(() => periodGoals.filter(g => g.completed).length, [periodGoals]);
  const periodRate = useMemo(() => {
    return periodGoalsSet > 0 ? Math.round((periodCompleted / periodGoalsSet) * 100) : 0;
  }, [periodGoalsSet, periodCompleted]);

  // Performance Chart Data (Days in selected week or month)
  const performanceData = useMemo(() => {
    let days: Date[] = [];
    if (timeframe === "week" && periodStart && periodEnd) {
      days = eachDayOfInterval({ start: periodStart, end: periodEnd });
    } else if (timeframe === "month" && periodStart && periodEnd) {
      days = eachDayOfInterval({ start: periodStart, end: periodEnd });
    } else {
      // All-time: fallback to last 30 days
      days = eachDayOfInterval({
        start: subDays(new Date(), 29),
        end: new Date()
      });
    }

    return days.map(day => {
      const dStr = format(day, "yyyy-MM-dd");
      const dayGoals = (goals || []).filter(g => g.date === dStr);
      return {
        date: day,
        set: dayGoals.length,
        completed: dayGoals.filter(g => g.completed).length
      };
    });
  }, [goals, timeframe, periodStart, periodEnd]);

  // Category breakdown for selected period
  const categoryData = useMemo(() => {
    const categoriesList = customConfig?.categories || [];
    const sourceGoals = periodGoals.length > 0 ? periodGoals : (goals || []);

    return categoriesList
      .map(cat => {
        const catGoals = sourceGoals.filter(g => g.category === cat.id);
        const rate =
          catGoals.length > 0
            ? Math.round((catGoals.filter(g => g.completed).length / catGoals.length) * 100)
            : 0;
        return {
          name: cat.name,
          total: catGoals.length,
          completed: catGoals.filter(g => g.completed).length,
          rate,
          id: cat.id
        };
      })
      .filter(c => c.total > 0);
  }, [periodGoals, goals, customConfig?.categories]);

  // Weekday Performance (derived from period goals, fallback to all goals if period empty)
  const weekdayPerf = useMemo(() => {
    const targetGoals = periodGoals.length > 0 ? periodGoals : (goals || []);
    return getWeekdayPerformance(targetGoals);
  }, [periodGoals, goals]);

  // Hourly Productivity
  const hourlyProductivity = useMemo(() => {
    const targetGoals = periodGoals.length > 0 ? periodGoals : (goals || []);
    return getHourlyProductivity(targetGoals);
  }, [periodGoals, goals]);

  // Priority Breakdown
  const priorityBreakdown = useMemo(() => {
    const targetGoals = periodGoals.length > 0 ? periodGoals : (goals || []);
    return getPriorityBreakdown(targetGoals);
  }, [periodGoals, goals]);

  // Mood/Energy Correlation
  const moodCorrelation = useMemo(
    () => getMoodEnergyCorrelation(goals || [], dailyMetadata || {}),
    [goals, dailyMetadata]
  );

  // Avg Completion Time
  const avgTime = useMemo(() => getAverageCompletionTime(goals || []), [goals]);

  // Trend Data (30 Days)
  const trendData = useMemo(() => getGoalTrend(goals || []), [goals]);

  // Unfinished business
  const unfinishedGoals = useMemo(() => getUnfinishedBusiness(goals || []), [goals]);

  // Milestone checks
  const milestones = useMemo(() => getMilestones(goals || []), [goals]);

  // Projected Streak
  const projectedStreak = useMemo(() => getProjectedStreak(goals || []), [goals]);

  // Heatmap completed daily count
  const heatmapData = useMemo(() => getDailyHeatmap(goals || []), [goals]);

  // Velocity Calculation for selected timeframe
  const velocityMetrics = useMemo(() => {
    if (timeframe === "week") {
      const daysCount = 7;
      const velocity = (periodCompleted / daysCount).toFixed(1);
      return {
        rateLabel: "Goal Velocity (This Week)",
        velocity: `${velocity} goals/day`,
        periodDone: `${periodCompleted} completed`,
        allTimeDone: `${allTimeCompleted} total completed`
      };
    } else if (timeframe === "month") {
      const daysCount = getDaysInMonth(selectedDate);
      const velocity = (periodCompleted / daysCount).toFixed(1);
      return {
        rateLabel: "Goal Velocity (This Month)",
        velocity: `${velocity} goals/day`,
        periodDone: `${periodCompleted} completed`,
        allTimeDone: `${allTimeCompleted} total completed`
      };
    } else {
      const days = 30;
      const velocity = (periodCompleted / Math.max(days, 1)).toFixed(1);
      return {
        rateLabel: "Goal Velocity (30 Days)",
        velocity: `${velocity} goals/day`,
        periodDone: `${periodCompleted} completed`,
        allTimeDone: `${allTimeCompleted} total completed`
      };
    }
  }, [timeframe, periodCompleted, allTimeCompleted, selectedDate]);

  // Available months for quick jumping (last 18 months)
  const monthOptions = useMemo(() => {
    const options: { label: string; date: Date }[] = [];
    const now = new Date();
    for (let i = 0; i < 18; i++) {
      const d = subMonths(now, i);
      options.push({
        label: format(d, "MMMM yyyy"),
        date: d
      });
    }
    return options;
  }, []);

  // Available weeks for quick jumping (last 12 weeks)
  const weekOptions = useMemo(() => {
    const options: { label: string; date: Date }[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = subWeeks(now, i);
      const start = startOfWeek(d, { weekStartsOn: 1 });
      const end = endOfWeek(d, { weekStartsOn: 1 });
      const prefix = i === 0 ? "This Week" : i === 1 ? "Last Week" : `${i} weeks ago`;
      options.push({
        label: `${prefix} (${format(start, "MMM d")} - ${format(end, "MMM d")})`,
        date: d
      });
    }
    return options;
  }, []);

  const handleGetInsights = async () => {
    if (!groqApiKey) return toast.error("Groq API key required");
    setIsCoaching(true);
    try {
      const targetGoals = periodGoals.length > 0 ? periodGoals : (goals || []);
      const insights = await generateInsights(targetGoals, groqApiKey);
      setAiAdvice(insights);
    } catch (e: any) {
      toast.error("Failed to generate insights: " + e.message);
    } finally {
      setIsCoaching(false);
    }
  };

  // Empty state check
  if (!goals || goals.length === 0) {
    return (
      <Layout title="Insights & Progress">
        <div className="p-6 max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[500px] text-center">
          <div className="p-4 bg-muted/30 dark:bg-muted/15 rounded-full text-muted-foreground mb-4">
            <BarChart3 className="w-12 h-12 text-primary opacity-60" />
          </div>
          <h2 className="text-xl font-bold text-foreground">No stats data available</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">
            Start tracking and completing goals in your Task list or Kanban board. Once you add and complete goals, insights and trends will display here.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Insights & Progress">
      <div className="p-6 max-w-7xl mx-auto space-y-8">
        {/* Page Title & Actions */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <BarChart3 className="w-8 h-8 text-primary" />
              Insights & Progress
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Comprehensive analytics, trends, and productivity metrics.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              className="bg-muted hover:bg-muted/80 text-foreground p-2 rounded-lg border border-border transition flex items-center justify-center cursor-pointer"
              title="Recalculate Insights"
            >
              <RefreshCw size={18} className={isRefreshing ? "animate-spin" : ""} />
            </button>
            {aiFeaturesConfig?.aiInsights && (
              <button
                onClick={handleGetInsights}
                disabled={isCoaching || goals.length === 0}
                className="bg-primary/10 text-primary hover:bg-primary/20 font-bold py-2 px-4 rounded-lg border border-primary/20 transition flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isCoaching ? <Sparkles className="animate-spin" size={18} /> : <Bot size={18} />}
                Ask AI Coach
              </button>
            )}
          </div>
        </div>

        {/* Timeframe & Date Navigation Toolbar */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* View Mode Selector: Week / Month / All Time */}
          <div className="flex items-center p-1 bg-muted/60 rounded-xl border border-border/40 shrink-0">
            <button
              type="button"
              onClick={() => setTimeframe("week")}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                timeframe === "week"
                  ? "bg-background text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Week View
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("month")}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                timeframe === "month"
                  ? "bg-background text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Month View
            </button>
            <button
              type="button"
              onClick={() => setTimeframe("all")}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                timeframe === "all"
                  ? "bg-background text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Time
            </button>
          </div>

          {/* Date Navigator (Previous / Next / Label) */}
          {timeframe !== "all" ? (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handlePrev}
                className="p-2 rounded-lg border border-border bg-input-background hover:bg-muted text-foreground transition cursor-pointer"
                title={timeframe === "week" ? "Previous Week" : "Previous Month"}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 px-4 py-1.5 rounded-lg border border-border bg-input-background text-xs font-bold text-foreground">
                <Calendar className="w-4 h-4 text-primary" />
                <span>{periodLabel}</span>
              </div>

              <button
                type="button"
                onClick={handleNext}
                disabled={!canGoNext}
                className="p-2 rounded-lg border border-border bg-input-background hover:bg-muted text-foreground transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                title={timeframe === "week" ? "Next Week" : "Next Month"}
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {!isCurrentPeriod && (
                <button
                  type="button"
                  onClick={handleResetToCurrent}
                  className="px-2.5 py-1.5 rounded-lg border border-primary/30 bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition flex items-center gap-1 cursor-pointer"
                  title="Jump to current period"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Current {timeframe === "week" ? "Week" : "Month"}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-input-background text-xs font-semibold text-muted-foreground">
              <span>Displaying complete history of all tracked goals</span>
            </div>
          )}

          {/* Quick Dropdown Picker for Any Past Month / Week (shadcn UI Select) */}
          <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
            {timeframe === "month" && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">Jump to:</span>
                <Select
                  value={format(selectedDate, "yyyy-MM")}
                  onValueChange={val => {
                    const [year, month] = val.split("-").map(Number);
                    setSelectedDate(new Date(year, month - 1, 1));
                  }}
                >
                  <SelectTrigger className="w-[170px] h-9 text-xs font-semibold bg-input-background border-border">
                    <SelectValue placeholder="Select month" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64 bg-card border-border shadow-xl">
                    {monthOptions.map(opt => (
                      <SelectItem
                        key={format(opt.date, "yyyy-MM")}
                        value={format(opt.date, "yyyy-MM")}
                        className="text-xs font-medium cursor-pointer"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {timeframe === "week" && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">Jump to:</span>
                <Select
                  value={format(startOfWeek(selectedDate, { weekStartsOn: 1 }), "yyyy-MM-dd")}
                  onValueChange={val => {
                    const picked = parseISO(val);
                    setSelectedDate(picked);
                  }}
                >
                  <SelectTrigger className="w-[220px] h-9 text-xs font-semibold bg-input-background border-border">
                    <SelectValue placeholder="Select week" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64 bg-card border-border shadow-xl">
                    {weekOptions.map(opt => (
                      <SelectItem
                        key={format(startOfWeek(opt.date, { weekStartsOn: 1 }), "yyyy-MM-dd")}
                        value={format(startOfWeek(opt.date, { weekStartsOn: 1 }), "yyyy-MM-dd")}
                        className="text-xs font-medium cursor-pointer"
                      >
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>

        {/* AI Insights Card */}
        {isCoaching ? (
          <div className="p-6 rounded-xl border border-primary/20 bg-primary/5 animate-pulse flex items-start gap-4 shadow-sm">
            <div className="p-3 bg-primary/10 rounded-full text-primary shrink-0 w-12 h-12 flex items-center justify-center">
              <Bot size={26} className="opacity-50" />
            </div>
            <div className="flex-1 space-y-4 pt-1">
              <div className="h-5 bg-primary/20 rounded w-1/3" />
              <div className="space-y-2">
                <div className="h-3.5 bg-primary/10 rounded w-full" />
                <div className="h-3.5 bg-primary/10 rounded w-5/6" />
                <div className="h-3.5 bg-primary/10 rounded w-4/5" />
              </div>
            </div>
          </div>
        ) : aiAdvice ? (
          <div className="p-6 rounded-xl border border-primary/30 bg-primary/5 flex items-start gap-4 shadow-sm transition-all duration-300 animate-in fade-in slide-in-from-bottom-2">
            <div className="p-3 bg-primary/10 rounded-full text-primary shrink-0">
              <Bot size={26} />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-primary mb-2 text-lg">
                AI Coach Insights ({periodLabel})
              </h3>
              <div className="text-sm text-foreground/80 leading-relaxed space-y-2">
                <ReactMarkdown
                  components={{
                    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                    ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
                    ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
                    li: ({ children }) => <li className="mb-0.5">{children}</li>,
                    strong: ({ children }) => <strong className="font-bold text-foreground">{children}</strong>,
                  }}
                >
                  {aiAdvice}
                </ReactMarkdown>
              </div>
              <button
                onClick={() => setAiAdvice(null)}
                className="mt-4 text-xs text-primary hover:underline font-semibold cursor-pointer"
              >
                Dismiss Insights
              </button>
            </div>
          </div>
        ) : null}

        {/* Global Loading Overlay */}
        {isRefreshing ? (
          <div className="h-[400px] flex flex-col justify-center items-center gap-3">
            <RefreshCw className="animate-spin text-primary w-8 h-8" />
            <p className="text-sm text-muted-foreground font-medium">Analyzing goals and calculations...</p>
          </div>
        ) : (
          <>
            {/* Top Summaries */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard
                icon={<Fire size={24} className="text-orange-500" />}
                label="Current Streak"
                value={`${currentStreak} Days`}
                bgColor="bg-orange-500/10"
                secondaryLabel="Active streak"
              />
              <StatCard
                icon={<CheckCircle size={24} className="text-green-500" />}
                label={
                  timeframe === "week"
                    ? "Week Completion Rate"
                    : timeframe === "month"
                    ? "Month Completion Rate"
                    : "Overall Rate"
                }
                value={`${periodRate}%`}
                bgColor="bg-green-500/10"
                secondaryLabel={`${periodCompleted} of ${periodGoalsSet} completed in ${periodLabel}`}
              />
              <StatCard
                icon={<ListChecks size={24} className="text-blue-500" />}
                label={timeframe === "all" ? "Total Goals Set" : "Period Goals Set"}
                value={timeframe === "all" ? allTimeGoalsSet.toString() : `${periodGoalsSet} Goals`}
                bgColor="bg-blue-500/10"
                secondaryLabel={
                  timeframe === "all" ? "All time total" : `${allTimeGoalsSet} total all-time`
                }
              />
            </div>

            {/* Velocity Overview */}
            <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl shadow-xl hover:border-violet-500/40 hover:shadow-[0_8px_30px_rgba(139,92,246,0.08)] transition-all duration-300">
              <div className="py-6 p-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-border">
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                      {velocityMetrics.rateLabel}
                    </p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">
                      {velocityMetrics.velocity}
                    </p>
                  </div>
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                      Completed in Period
                    </p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">
                      {velocityMetrics.periodDone}
                    </p>
                  </div>
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                      Total Completed Goals
                    </p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">
                      {velocityMetrics.allTimeDone}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Performance Chart & Category Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <ErrorBoundary>
                <WeeklyPerformanceChart
                  data={performanceData}
                  title={
                    timeframe === "month"
                      ? `Monthly Performance`
                      : timeframe === "week"
                      ? `Weekly Performance`
                      : `Performance Trend (Last 30 Days)`
                  }
                  subtitle={periodLabel}
                  timeframe={timeframe}
                />
              </ErrorBoundary>
              <ErrorBoundary>
                <CategoryBreakdownChart data={categoryData} />
              </ErrorBoundary>
            </div>

            <ErrorBoundary>
              <ProductivityCharts weekdayData={weekdayPerf} hourlyData={hourlyProductivity} />
            </ErrorBoundary>

            <ErrorBoundary>
              <PriorityAndTrendCharts priorityData={priorityBreakdown} trendData={trendData} />
            </ErrorBoundary>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <ErrorBoundary>
                <MoodCorrelationChart data={moodCorrelation} />
              </ErrorBoundary>
              <ErrorBoundary>
                <DailyActivityHeatmap data={heatmapData} />
              </ErrorBoundary>
            </div>

            {/* Achievements, Streaks, and Pending Items */}
            <StreakAndMilestones
              milestones={milestones}
              unfinishedGoals={unfinishedGoals}
              projectedStreak={projectedStreak}
              avgTime={avgTime}
            />
          </>
        )}
      </div>
    </Layout>
  );
}

function StatCard({
  icon,
  label,
  value,
  bgColor,
  secondaryLabel
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  bgColor: string;
  secondaryLabel?: string;
}) {
  let hoverGlow = "hover:border-primary/45 hover:shadow-[0_8px_30px_rgba(99,102,241,0.12)]";
  if (label.toLowerCase().includes("streak")) {
    hoverGlow = "hover:border-orange-500/40 hover:shadow-[0_8px_30px_rgba(249,115,22,0.12)]";
  } else if (label.toLowerCase().includes("rate")) {
    hoverGlow = "hover:border-green-500/40 hover:shadow-[0_8px_30px_rgba(16,185,129,0.12)]";
  } else if (label.toLowerCase().includes("total") || label.toLowerCase().includes("goals")) {
    hoverGlow = "hover:border-blue-500/40 hover:shadow-[0_8px_30px_rgba(59,130,246,0.12)]";
  }

  return (
    <div
      className={`bg-card/70 border border-border backdrop-blur-md rounded-2xl shadow-xl flex items-center p-6 hover:-translate-y-0.5 transition-all duration-300 ${hoverGlow}`}
    >
      <div className={`${bgColor} p-3.5 rounded-xl mr-4 shrink-0`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">{label}</p>
        <h3 className="text-2xl font-black mt-1 text-foreground truncate">{value}</h3>
        {secondaryLabel && (
          <p className="text-[10px] text-muted-foreground/80 mt-0.5 truncate">{secondaryLabel}</p>
        )}
      </div>
    </div>
  );
}
