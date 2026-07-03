import { useState, useMemo, useCallback } from "react";
import { Layout } from "../app/components/Layout";
import { useApp } from "../app/store";
import { Flame as Fire, CheckCircle, ListChecks, Bot, Sparkles, RefreshCw, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { format, subDays, eachDayOfInterval } from "date-fns";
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
  getGoalVelocity,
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

export default function StatsView() {
  const { goals, dailyMetadata, groqApiKey, aiFeaturesConfig, customConfig } = useApp();
  const [isCoaching, setIsCoaching] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Recalculate/refresh insights simulation
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    const timer = setTimeout(() => {
      setIsRefreshing(false);
      toast.success("Insights and analytics updated successfully");
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Calculate metrics using useMemo
  const currentStreak = useMemo(() => calculateCurrentStreak(goals || []), [goals]);
  const totalGoalsSet = useMemo(() => (goals || []).length, [goals]);

  const todayRate = useMemo(() => {
    if (!goals || goals.length === 0) return 0;
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const todaysGoals = goals.filter(g => g.date === todayStr);
    const completed = todaysGoals.filter(g => g.completed).length;
    return todaysGoals.length > 0 ? Math.round((completed / todaysGoals.length) * 100) : 0;
  }, [goals]);

  // Weekly data prop formatted: { date: Date, set: number, completed: number }[]
  const weeklyData = useMemo(() => {
    const last7Days = eachDayOfInterval({
      start: subDays(new Date(), 6),
      end: new Date()
    });

    return last7Days.map(day => {
      const dStr = format(day, "yyyy-MM-dd");
      const dayGoals = (goals || []).filter(g => g.date === dStr);
      return {
        date: day,
        set: dayGoals.length,
        completed: dayGoals.filter(g => g.completed).length
      };
    });
  }, [goals]);

  // Category breakdown
  const categoryData = useMemo(() => {
    const categoriesList = customConfig?.categories || [];
    const last30DaysLimit = subDays(new Date(), 30);
    const recentGoals = (goals || []).filter(g => g.date && new Date(g.date) >= last30DaysLimit);

    return categoriesList.map(cat => {
      const catGoals = recentGoals.filter(g => g.category === cat.id);
      const rate = catGoals.length > 0 ? Math.round((catGoals.filter(g => g.completed).length / catGoals.length) * 100) : 0;
      return { name: cat.name, total: catGoals.length, completed: catGoals.filter(g => g.completed).length, rate, id: cat.id };
    }).filter(c => c.total > 0);
  }, [goals, customConfig?.categories]);

  // Weekday Performance
  const weekdayPerf = useMemo(() => getWeekdayPerformance(goals || []), [goals]);

  // Hourly Productivity
  const hourlyProductivity = useMemo(() => getHourlyProductivity(goals || []), [goals]);

  // Priority Breakdown
  const priorityBreakdown = useMemo(() => getPriorityBreakdown(goals || []), [goals]);

  // Mood/Energy Correlation
  const moodCorrelation = useMemo(() => getMoodEnergyCorrelation(goals || [], dailyMetadata || {}), [goals, dailyMetadata]);

  // Avg Completion Time
  const avgTime = useMemo(() => getAverageCompletionTime(goals || []), [goals]);

  // Trend (30 Days)
  const trendData = useMemo(() => getGoalTrend(goals || []), [goals]);

  // Unfinished business
  const unfinishedGoals = useMemo(() => getUnfinishedBusiness(goals || []), [goals]);

  // Milestone checks
  const milestones = useMemo(() => getMilestones(goals || []), [goals]);

  // Projected Streak
  const projectedStreak = useMemo(() => getProjectedStreak(goals || []), [goals]);

  // Heatmap completed daily count
  const heatmapData = useMemo(() => getDailyHeatmap(goals || []), [goals]);

  // Velocity Stats
  const velocity = useMemo(() => getGoalVelocity(goals || []), [goals]);

  const handleGetInsights = async () => {
    if (!groqApiKey) return toast.error("Groq API key required");
    setIsCoaching(true);
    try {
      const last30DaysLimit = subDays(new Date(), 30);
      const recentGoals = (goals || []).filter(g => g.date && new Date(g.date) >= last30DaysLimit);
      const insights = await generateInsights(recentGoals, groqApiKey);
      setAiAdvice(insights);
    } catch (e: any) {
      toast.error("Failed to generate insights: " + e.message);
    } finally {
      setIsCoaching(false);
    }
  };

  // Safe empty state check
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
            <div className="p-3 bg-primary/10 rounded-full text-primary shrink-0"><Bot size={26} /></div>
            <div className="flex-1">
              <h3 className="font-bold text-primary mb-2 text-lg">AI Coach Insights (Last 30 Days)</h3>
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
              <button onClick={() => setAiAdvice(null)} className="mt-4 text-xs text-primary hover:underline font-semibold cursor-pointer">Dismiss Insights</button>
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
                secondaryLabel="Goal streak"
              />
              <StatCard
                icon={<CheckCircle size={24} className="text-green-500" />}
                label="Today's Rate"
                value={`${todayRate}%`}
                bgColor="bg-green-500/10"
                secondaryLabel="Today's goal completion"
              />
              <StatCard
                icon={<ListChecks size={24} className="text-blue-500" />}
                label="Total Goals Set"
                value={totalGoalsSet.toString()}
                bgColor="bg-blue-500/10"
                secondaryLabel="All time"
              />
            </div>

            {/* Velocity Overview */}
            <div className="bg-card/70 border border-border backdrop-blur-md rounded-2xl shadow-xl hover:border-violet-500/40 hover:shadow-[0_8px_30px_rgba(139,92,246,0.08)] transition-all duration-300">
              <div className="py-6 p-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-border">
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Goal Velocity (7 Days)</p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">{velocity.last7Days} goals/day</p>
                  </div>
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Goal Velocity (30 Days)</p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">{velocity.last30Days} goals/day</p>
                  </div>
                  <div className="pt-4 sm:pt-0">
                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Total Completed Goals</p>
                    <p className="text-2xl font-extrabold mt-1 text-foreground">{velocity.allTime} completed</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Rows wrapped in ErrorBoundary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <ErrorBoundary>
                <WeeklyPerformanceChart data={weeklyData} />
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

function StatCard({ icon, label, value, bgColor, secondaryLabel }: {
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
  } else if (label.toLowerCase().includes("total")) {
    hoverGlow = "hover:border-blue-500/40 hover:shadow-[0_8px_30px_rgba(59,130,246,0.12)]";
  }

  return (
    <div className={`bg-card/70 border border-border backdrop-blur-md rounded-2xl shadow-xl flex items-center p-6 hover:-translate-y-0.5 transition-all duration-300 ${hoverGlow}`}>
      <div className={`${bgColor} p-3.5 rounded-xl mr-4 shrink-0`}>
        {icon}
      </div>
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
