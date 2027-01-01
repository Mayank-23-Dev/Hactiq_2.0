// src/pages/StatsView.tsx
import { useState, useMemo } from "react";
import { useNavigate } from "react-router";
import { Layout } from "../app/components/Layout";
import { useApp } from "../app/store";
import { format, subDays, eachDayOfInterval, startOfDay } from "date-fns";
import { Flame, Sparkles, ArrowRight, Loader2, Target } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { WeeklyPerformanceChart } from "../app/components/stats/WeeklyPerformanceChart";
import { ProductivityCharts } from "../app/components/stats/ProductivityCharts";
import { PriorityAndTrendCharts } from "../app/components/stats/PriorityAndTrendCharts";
import { StreakAndMilestones } from "../app/components/stats/StreakAndMilestones";
import { ErrorBoundary } from "../app/components/ErrorBoundary";
import {
  calculateCurrentStreak,
  getWeekdayPerformance,
  getHourlyProductivity,
  getPriorityBreakdown,
  getGoalTrend,
  getMilestones,
  getUnfinishedBusiness,
  getProjectedStreak,
  getAverageCompletionTime,
} from "../lib/stats-helper";
import { generateInsights } from "../lib/groq";
import { isAIConfigured } from "../lib/ai";

const CATEGORY_COLORS = ["#16a34a", "#2563eb", "#ea580c", "#7c3aed", "#525252"];
type RangeKey = "7d" | "30d" | "90d" | "all";

const RANGE_OPTIONS: { id: RangeKey; label: string }[] = [
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "90d", label: "90d" },
  { id: "all", label: "All" },
];

export default function StatsView() {
  const { goals, streakGoals, templates, groqApiKey } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"overview" | "details">("overview");
  const [range, setRange] = useState<RangeKey>("30d");
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [isCoaching, setIsCoaching] = useState(false);

  const allGoals = goals || [];
  const safeGoals = useMemo(() => {
    if (range === "all") return allGoals;
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    const cutoff = format(subDays(startOfDay(new Date()), days - 1), "yyyy-MM-dd");
    return allGoals.filter((g) => g && g.date && g.date >= cutoff);
  }, [allGoals, range]);

  const totalGoals = safeGoals.length;
  const completedGoals = safeGoals.filter((g) => g && g.completed).length;
  const completionRate = totalGoals > 0 ? Math.round((completedGoals / totalGoals) * 100) : 0;
  const currentStreak = calculateCurrentStreak(allGoals);
  const activeHabits = (streakGoals || []).filter((s) => s && s.active).length;

  // Monthly Plans progress summary (from Goals / templates)
  const planSummaries = useMemo(() => {
    return (templates || []).slice(0, 6).map((t) => {
      const items = t.items || [];
      if (items.length === 0) {
        return { id: t.id, name: t.name, pct: 0, done: 0, total: 0, dueDate: t.dueDate };
      }
      let pctSum = 0;
      let done = 0;
      items.forEach((item) => {
        const hasMetric =
          item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
        if (hasMetric) {
          const start = item.startValue ?? 0;
          const target = item.targetValue ?? 1;
          const current = item.currentValue ?? start;
          const ratio = Math.min(1, Math.max(0, (current - start) / (target - start)));
          pctSum += ratio;
          if (ratio >= 1) done++;
        } else {
          const isDone = (item.currentValue ?? 0) >= 1;
          pctSum += isDone ? 1 : 0;
          if (isDone) done++;
        }
      });
      return {
        id: t.id,
        name: t.name,
        pct: Math.round((pctSum / items.length) * 100),
        done,
        total: items.length,
        dueDate: t.dueDate,
      };
    });
  }, [templates]);

  // 12-week compact heatmap matrix (uses all goals so streak history stays rich)
  const { heatmapCols, monthLabels } = useMemo(() => {
    const today = startOfDay(new Date());
    const start = subDays(today, 83);
    const days = eachDayOfInterval({ start, end: today });
    const countsByDay: Record<string, number> = {};
    allGoals.forEach((g) => {
      if (g?.completed && g.date) {
        countsByDay[g.date] = (countsByDay[g.date] || 0) + 1;
      }
    });

    const cols: { dateStr: string; count: number; isToday: boolean }[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      cols.push(
        days.slice(i, i + 7).map((d) => {
          const dateStr = format(d, "yyyy-MM-dd");
          return {
            dateStr,
            count: countsByDay[dateStr] || 0,
            isToday: dateStr === format(today, "yyyy-MM-dd"),
          };
        })
      );
    }

    const labels: { label: string; colIdx: number }[] = [];
    let lastMonth = "";
    cols.forEach((col, idx) => {
      const m = format(new Date(col[0].dateStr + "T00:00:00"), "MMM");
      if (m !== lastMonth) {
        labels.push({ label: m, colIdx: idx });
        lastMonth = m;
      }
    });

    return { heatmapCols: cols, monthLabels: labels };
  }, [allGoals]);

  // Categories breakdown (live percentages for selected range)
  const categories = useMemo(() => {
    const counts: Record<string, number> = {};
    safeGoals.forEach((g) => {
      const cat = g?.category || "Other";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const entries = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const sum = entries.reduce((acc, [, v]) => acc + v, 0) || 1;
    return entries.map(([name, count], idx) => ({
      name,
      count,
      pct: Math.round((count / sum) * 100),
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [safeGoals]);

  const arcRadius = 70;
  const arcCirc = Math.PI * arcRadius;
  const arcOffset = arcCirc * (1 - Math.max(0, Math.min(100, completionRate)) / 100);

  const weeklyChartData = useMemo(() => {
    const today = startOfDay(new Date());
    const numDays = range === "7d" ? 7 : range === "30d" ? 14 : 7;
    return Array.from({ length: numDays }, (_, i) => {
      const d = subDays(today, numDays - 1 - i);
      const dStr = format(d, "yyyy-MM-dd");
      const dayGoals = allGoals.filter((g) => g && g.date === dStr);
      return {
        date: d,
        set: dayGoals.length,
        completed: dayGoals.filter((g) => g.completed).length,
      };
    });
  }, [allGoals, range]);

  const weekdayData = useMemo(() => getWeekdayPerformance(safeGoals), [safeGoals]);
  const hourlyData = useMemo(() => getHourlyProductivity(safeGoals), [safeGoals]);
  const priorityData = useMemo(() => getPriorityBreakdown(safeGoals), [safeGoals]);
  const trendData = useMemo(() => getGoalTrend(safeGoals), [safeGoals]);
  const milestones = useMemo(() => getMilestones(allGoals), [allGoals]);
  const unfinishedGoals = useMemo(() => getUnfinishedBusiness(allGoals), [allGoals]);
  const projectedStreak = useMemo(() => getProjectedStreak(allGoals), [allGoals]);
  const avgTime = useMemo(() => getAverageCompletionTime(safeGoals), [safeGoals]);

  const handleGenerateAdvice = async () => {
    if (!isAIConfigured(groqApiKey)) {
      toast.error("Configure an AI provider in Settings → AI Coach first.");
      return;
    }
    setIsCoaching(true);
    try {
      const advice = await generateInsights(safeGoals.slice(0, 60), groqApiKey);
      setAiAdvice(advice);
    } catch (err: any) {
      toast.error(err?.message || "Could not generate insights.");
    } finally {
      setIsCoaching(false);
    }
  };

  return (
    <Layout title="Insights">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-8 py-7 space-y-6">
        {/* Header + Range Filter + Underline Tabs */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display-heading text-[28px] leading-[1.15] text-foreground">
              Insights
            </h1>

            <div className="flex items-center gap-2">
              {/* Date Range Segmented Filter */}
              <div className="inline-flex items-center p-0.5 rounded-[8px] border border-border bg-muted/60">
                {RANGE_OPTIONS.map((opt) => {
                  const active = range === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRange(opt.id)}
                      className={`h-7 px-2.5 rounded-[6px] text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-card text-foreground border border-border"
                          : "text-muted-foreground hover:text-foreground border border-transparent"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleGenerateAdvice}
                disabled={isCoaching}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
              >
                {isCoaching ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" strokeWidth={1.6} />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.6} />
                )}
                AI summary
              </button>
            </div>
          </div>

          <div className="flex items-center gap-5 border-b border-border">
            {(["overview", "details"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`pb-2.5 text-[13px] font-medium border-b-2 -mb-px transition-colors capitalize cursor-pointer ${
                  tab === t
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Optional AI Advice Callout */}
        {aiAdvice && (
          <div className="dub-card p-4 bg-muted/40 text-[13px] text-foreground prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown>{aiAdvice}</ReactMarkdown>
          </div>
        )}

        {tab === "overview" ? (
          <>
            {/* Top 3-Column Bento Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Card 1: Streak + 12-week heatmap */}
              <div className="dub-card p-5 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[13px] font-medium text-muted-foreground">Streak</p>
                    <Flame className={`w-3.5 h-3.5 ${currentStreak > 0 ? "text-[#16a34a]" : "text-muted-foreground"}`} strokeWidth={1.6} />
                  </div>
                  <p className="font-mono text-[28px] font-medium leading-tight text-foreground tabular-nums">
                    {currentStreak} {currentStreak === 1 ? "day" : "days"}
                  </p>
                  <p className="text-[12px] text-muted-foreground mt-1">
                    {currentStreak > 0
                      ? "Keep completing one goal daily to extend it."
                      : "Start a fresh streak today."}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-mono text-muted-foreground px-0.5">
                    {monthLabels.map((m) => (
                      <span key={m.label + m.colIdx}>{m.label}</span>
                    ))}
                  </div>
                  <div className="grid grid-cols-12 gap-1.5">
                    {heatmapCols.map((col, ci) => (
                      <div key={ci} className="grid grid-rows-7 gap-1.5">
                        {col.map((cell) => {
                          let bg = "bg-muted border border-transparent";
                          if (cell.count >= 4) bg = "bg-[#15803d] border border-transparent";
                          else if (cell.count >= 2) bg = "bg-[#16a34a] border border-transparent";
                          else if (cell.count === 1) bg = "bg-[#86efac] dark:bg-[#166534] border border-transparent";
                          else if (cell.isToday) bg = "bg-transparent border border-dashed border-[#2563eb]";
                          return (
                            <div
                              key={cell.dateStr}
                              title={`${cell.dateStr}: ${cell.count} completed`}
                              className={`aspect-square rounded-[4px] ${bg}`}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Card 2: Stacked KPI Cards */}
              <div className="grid grid-rows-2 gap-4">
                <div className="dub-card p-5 flex flex-col justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-muted-foreground mb-1">
                      Goals completed
                    </p>
                    <p className="font-mono text-[28px] font-medium text-foreground tabular-nums">
                      {completedGoals.toLocaleString()}
                    </p>
                  </div>
                  <p className="text-[12px] text-muted-foreground mt-2">
                    Out of {totalGoals.toLocaleString()} tracked ({range === "all" ? "all time" : `last ${range}`})
                  </p>
                </div>

                <div className="dub-card p-5 flex flex-col justify-between">
                  <div>
                    <p className="text-[13px] font-medium text-muted-foreground mb-1">
                      Active habits
                    </p>
                    <p className="font-mono text-[22px] font-medium text-foreground tabular-nums">
                      {activeHabits} {activeHabits === 1 ? "habit" : "habits"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/streak-goals")}
                    className="mt-3 self-start inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer"
                  >
                    Manage habits
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Card 3: Accent Spotlight Gauge Card */}
              <div className="rounded-[12px] border border-[#2563eb]/20 bg-[#eff6ff] dark:bg-[#0f2922] dark:border-[#16a34a]/30 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium text-[#1e3a8a] dark:text-[#d1fae5]">
                    Completion rate
                  </p>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/25 text-[#2563eb] dark:text-[#6ee7b7]">
                    {completionRate >= 75 ? "Strong" : completionRate >= 40 ? "Steady" : "Building"}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center py-2">
                  <svg viewBox="0 0 180 105" className="w-full max-w-[210px] overflow-visible">
                    <path
                      d="M 20 92 A 70 70 0 0 1 160 92"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="12"
                      strokeLinecap="round"
                      className="text-[#bfdbfe] dark:text-[#1f4d40]"
                    />
                    <path
                      d="M 20 92 A 70 70 0 0 1 160 92"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={arcCirc}
                      strokeDashoffset={arcOffset}
                      className="text-[#2563eb] dark:text-[#6ee7b7] transition-all duration-500"
                    />
                  </svg>
                  <p className="-mt-11 font-mono text-[32px] font-medium text-[#0f172a] dark:text-white tabular-nums">
                    {completionRate}%
                  </p>
                  <p className="text-[12px] text-[#3b5998] dark:text-[#a7f3d0] mt-0.5">
                    {range === "all" ? "overall completion" : `last ${range} completion`}
                  </p>
                </div>
              </div>
            </div>

            {/* Monthly Goal Plans Progress */}
            {planSummaries.length > 0 && (
              <div className="dub-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-[#2563eb]" strokeWidth={1.7} />
                    <h2 className="text-[14px] font-medium text-foreground">Monthly plans</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/goals")}
                    className="text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                  >
                    View all <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="divide-y divide-border">
                  {planSummaries.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => navigate("/goals")}
                      className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-foreground truncate">
                          {plan.name}
                        </p>
                        <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                          {plan.done}/{plan.total} targets{plan.dueDate ? ` · Due ${plan.dueDate}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-24 h-[3px] rounded-full bg-muted overflow-hidden hidden sm:block">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              plan.pct >= 100 ? "bg-[#16a34a]" : "bg-[#2563eb]"
                            }`}
                            style={{ width: `${plan.pct}%` }}
                          />
                        </div>
                        <span className="text-[12px] font-mono text-foreground tabular-nums w-9 text-right">
                          {plan.pct}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Section: Rhythm & Categories */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
              <div className="dub-card p-5 space-y-4">
                <div>
                  <p className="text-[14px] font-medium text-foreground">
                    {range === "30d" ? "Last 14 days" : "Recent rhythm"}
                  </p>
                  <p className="text-[12px] text-muted-foreground">
                    Goals set vs. completed
                  </p>
                </div>
                <ErrorBoundary>
                  <WeeklyPerformanceChart
                    data={weeklyChartData}
                    title={range === "30d" ? "Last 14 days" : "Last 7 days"}
                    subtitle="Goals set vs. completed"
                    timeframe="week"
                  />
                </ErrorBoundary>
              </div>

              <div className="dub-card p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <p className="text-[14px] font-medium text-foreground">Categories</p>
                  <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
                    {categories.length} groups
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden flex gap-0.5">
                  {categories.length === 0 ? (
                    <div className="w-full h-full bg-muted" />
                  ) : (
                    categories.map((cat) => (
                      <div
                        key={cat.name}
                        style={{ width: `${Math.max(cat.pct, 4)}%`, backgroundColor: cat.color }}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                      />
                    ))
                  )}
                </div>

                {categories.length === 0 ? (
                  <p className="text-[12px] text-muted-foreground py-3">
                    Add goals with categories to see your focus mix here.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {categories.map((cat) => (
                      <div
                        key={cat.name}
                        className="flex items-center justify-between text-[13px]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="truncate text-foreground">{cat.name}</span>
                        </div>
                        <span className="font-mono text-muted-foreground tabular-nums ml-2 shrink-0">
                          {cat.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <ErrorBoundary>
              <ProductivityCharts hourlyData={hourlyData} weekdayData={weekdayData} />
            </ErrorBoundary>
            <ErrorBoundary>
              <PriorityAndTrendCharts priorityData={priorityData} trendData={trendData} />
            </ErrorBoundary>
            <ErrorBoundary>
              <StreakAndMilestones
                milestones={milestones}
                unfinishedGoals={unfinishedGoals}
                projectedStreak={projectedStreak}
                avgTime={avgTime}
              />
            </ErrorBoundary>
          </div>
        )}
      </div>
    </Layout>
  );
}
