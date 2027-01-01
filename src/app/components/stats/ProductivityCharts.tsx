// src/app/components/stats/ProductivityCharts.tsx
import { memo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import type { WeekdayPerf } from "../../../lib/stats-helper";

interface ProductivityChartsProps {
  weekdayData: WeekdayPerf[];
  hourlyData: { hour: string; count: number }[];
}

export const ProductivityCharts = memo(function ProductivityCharts({
  weekdayData,
  hourlyData,
}: ProductivityChartsProps) {
  const bestDay = weekdayData.reduce(
    (max, day) => (day.rate > max.rate ? day : max),
    { dayName: "None", rate: 0 }
  );

  const hasWeekdayActivity = weekdayData.some((d) => d.rate > 0);
  const hasHourlyActivity = hourlyData.some((d) => d.count > 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Weekday Performance */}
      <div className="dub-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-medium text-foreground">Weekday rhythm</h3>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Completion rate by day of week
            </p>
          </div>
          {bestDay.rate > 0 && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full border border-border bg-muted/50 text-foreground shrink-0">
              {bestDay.dayName.slice(0, 3)} · {bestDay.rate}%
            </span>
          )}
        </div>

        {!hasWeekdayActivity ? (
          <p className="text-[12px] text-muted-foreground py-6">
            Complete a few goals to map your strongest days.
          </p>
        ) : (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdayData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="dayName"
                  tickFormatter={(val) => val.substring(0, 3)}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  domain={[0, 100]}
                  tickFormatter={(val) => `${val}%`}
                  tickCount={5}
                  width={42}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, "Completion"]}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--foreground)", fontWeight: 500 }}
                  cursor={{ fill: "var(--muted)", fillOpacity: 0.25 }}
                />
                <Bar dataKey="rate" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Hourly Productivity */}
      <div className="dub-card p-5 space-y-4">
        <div>
          <h3 className="text-[14px] font-medium text-foreground">Focus hours</h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            When you finish the most goals
          </p>
        </div>

        {!hasHourlyActivity ? (
          <p className="text-[12px] text-muted-foreground py-6">
            Completion timestamps will appear here as you check goals off.
          </p>
        ) : (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="hactiqFocusArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="hour"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  tickCount={4}
                  width={32}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}
                />
                <Tooltip
                  formatter={(value) => [value, "Completed"]}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--foreground)", fontWeight: 500 }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#2563eb"
                  fillOpacity={1}
                  fill="url(#hactiqFocusArea)"
                  strokeWidth={1.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
});
