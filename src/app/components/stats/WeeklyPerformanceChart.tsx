// src/app/components/stats/WeeklyPerformanceChart.tsx
import { memo } from "react";
import { format } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";

export interface WeeklyChartItem {
  date: Date;
  set: number;
  completed: number;
}

interface WeeklyPerformanceChartProps {
  data: WeeklyChartItem[];
  title?: string;
  subtitle?: string;
  timeframe?: "week" | "month" | "all";
}

export const WeeklyPerformanceChart = memo(function WeeklyPerformanceChart({
  data,
  title = "Performance Breakdown",
  subtitle,
  timeframe = "week"
}: WeeklyPerformanceChartProps) {
  const isMonthView = timeframe === "month" || data.length > 14;

  // Format data for Recharts
  const chartData = data.map(item => ({
    ...item,
    formattedDate: isMonthView ? format(item.date, "d") : format(item.date, "MM/dd"),
    labelDate: format(item.date, "EEE, MMM dd, yyyy")
  }));

  // Find max value to configure YAxis domain
  const maxVal = Math.max(...chartData.map(d => Math.max(d.set, d.completed)), 4);
  const barSize = isMonthView ? 6 : data.length > 10 ? 10 : 20;
  const barGap = isMonthView ? 1 : 4;
  const barCategoryGap = isMonthView ? 4 : 12;

  const totalSet = data.reduce((sum, d) => sum + d.set, 0);
  const totalCompleted = data.reduce((sum, d) => sum + d.completed, 0);

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardHeader className="flex flex-row justify-between items-center pb-2">
        <div>
          <CardTitle className="text-lg font-bold tracking-tight">{title}</CardTitle>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary font-medium">
            {totalCompleted}/{totalSet} Done
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              barGap={barGap}
              barCategoryGap={barCategoryGap}
              margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted/40" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                interval={isMonthView ? 1 : 0}
                className="text-xs font-medium fill-muted-foreground"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                domain={[0, Math.ceil(maxVal * 1.15)]}
                tickCount={6}
                width={35}
                className="text-xs font-medium fill-muted-foreground"
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", fillOpacity: 0.15 }}
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
                }}
                labelStyle={{ fontWeight: "bold", fontSize: "12px", color: "var(--foreground)" }}
                itemStyle={{ fontSize: "12px", padding: "2px 0", color: "var(--foreground)" }}
                labelFormatter={(_, items) => {
                  if (items && items[0]) {
                    return (items[0].payload as any).labelDate;
                  }
                  return "";
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{
                  paddingBottom: "15px",
                  fontSize: "12px",
                  fontWeight: 500
                }}
              />
              <Bar
                dataKey="set"
                name="Goals Set"
                fill="var(--primary)"
                radius={[3, 3, 0, 0]}
                barSize={barSize}
              />
              <Bar
                dataKey="completed"
                name="Completed"
                fill="#10b981"
                radius={[3, 3, 0, 0]}
                barSize={barSize}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
});
