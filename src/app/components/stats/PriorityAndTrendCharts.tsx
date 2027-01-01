// src/app/components/stats/PriorityAndTrendCharts.tsx
import { memo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Cell } from "recharts";
import type { PriorityBreakdown } from "../../../lib/stats-helper";

interface PriorityAndTrendChartsProps {
  priorityData: PriorityBreakdown[];
  trendData: { date: string; rate: number; count: number }[];
}

export const PriorityAndTrendCharts = memo(function PriorityAndTrendCharts({
  priorityData,
  trendData,
}: PriorityAndTrendChartsProps) {
  // Restrained monochrome ramp + single accent blue for high priority
  const BAR_COLORS = ["#2563eb", "#737373", "#a3a3a3"];
  const hasPriorityActivity = priorityData.some((d) => d.rate > 0);
  const hasTrendActivity = trendData.some((d) => d.rate > 0 || d.count > 0);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Priority Breakdown */}
      <div className="dub-card p-5 space-y-4">
        <div>
          <h3 className="text-[14px] font-medium text-foreground">By priority</h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Completion rate across urgency levels
          </p>
        </div>

        {!hasPriorityActivity ? (
          <p className="text-[12px] text-muted-foreground py-6">
            Add prioritized goals to compare follow-through.
          </p>
        ) : (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="priority"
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
                <Bar dataKey="rate" radius={[4, 4, 0, 0]} barSize={28}>
                  {priorityData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 30-Day Completion Trend */}
      <div className="dub-card p-5 space-y-4">
        <div>
          <h3 className="text-[14px] font-medium text-foreground">30-day trend</h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            Daily completion percentage over the last month
          </p>
        </div>

        {!hasTrendActivity ? (
          <p className="text-[12px] text-muted-foreground py-6">
            Your 30-day curve builds automatically as you log days.
          </p>
        ) : (
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="date"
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
                />
                <Line
                  type="monotone"
                  dataKey="rate"
                  stroke="var(--foreground)"
                  strokeWidth={1.75}
                  dot={false}
                  activeDot={{ r: 4, fill: "#2563eb", strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
});
