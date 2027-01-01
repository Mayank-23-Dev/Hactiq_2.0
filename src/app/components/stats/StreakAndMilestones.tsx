// src/app/components/stats/StreakAndMilestones.tsx
import { memo } from "react";
import { Award, Flame, Zap, Trophy, Check, AlertCircle } from "lucide-react";
import type { Milestone } from "../../../lib/stats-helper";
import type { Goal } from "../../store";

interface StreakAndMilestonesProps {
  milestones: Milestone[];
  unfinishedGoals: Goal[];
  projectedStreak: { current: number; projected: number };
  avgTime: number;
}

export const StreakAndMilestones = memo(function StreakAndMilestones({
  milestones,
  unfinishedGoals,
  projectedStreak,
  avgTime,
}: StreakAndMilestonesProps) {
  const getIcon = (iconName: string, achieved: boolean) => {
    const cls = `w-3.5 h-3.5 ${achieved ? "text-[#16a34a]" : "text-muted-foreground"}`;
    switch (iconName) {
      case "Award":
        return <Award className={cls} strokeWidth={1.6} />;
      case "Flame":
        return <Flame className={cls} strokeWidth={1.6} />;
      case "Zap":
        return <Zap className={cls} strokeWidth={1.6} />;
      case "Trophy":
        return <Trophy className={cls} strokeWidth={1.6} />;
      default:
        return <Check className={cls} strokeWidth={1.8} />;
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-4">
        {/* Milestones — flat divided list (no nested boxes, no rainbow icons) */}
        <div className="dub-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-medium text-foreground">Milestones</h3>
              <p className="text-[12px] text-muted-foreground mt-0.5">
                Progress across consistency and completion goals
              </p>
            </div>
            <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
              {milestones.filter((m) => m.achieved).length}/{milestones.length} unlocked
            </span>
          </div>

          <div className="divide-y divide-border">
            {milestones.map((m) => {
              const progress = m.progress ?? 0;
              const target = m.target || 1;
              const pct = Math.min(100, Math.round((progress / target) * 100));
              return (
                <div
                  key={m.id}
                  className="px-5 py-3.5 flex items-center gap-3.5 hover:bg-muted/30 transition-colors"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border ${
                      m.achieved
                        ? "border-[#16a34a]/30 bg-[#dcfce7] dark:bg-[#16a34a]/15"
                        : "border-border bg-muted/40"
                    }`}
                  >
                    {m.achieved ? (
                      <Check className="w-3.5 h-3.5 text-[#16a34a]" strokeWidth={2} />
                    ) : (
                      getIcon(m.icon, false)
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p
                        className={`text-[13px] font-medium truncate ${
                          m.achieved ? "text-foreground" : "text-foreground/90"
                        }`}
                      >
                        {m.title}
                      </p>
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                        {progress}/{target}
                      </span>
                    </div>
                    <p className="text-[12px] text-muted-foreground truncate mt-0.5">
                      {m.description}
                    </p>
                    <div className="mt-2 h-[3px] w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          m.achieved ? "bg-[#16a34a]" : "bg-[#2563eb]"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right rail: compact numeric cards without vertical gaps */}
        <div className="flex flex-col gap-4">
          <div className="dub-card p-5 space-y-4">
            <div>
              <p className="text-[13px] font-medium text-muted-foreground">Streak outlook</p>
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-foreground tabular-nums">
                {projectedStreak.current}
                <span className="text-[14px] font-normal text-muted-foreground ml-1.5">
                  {projectedStreak.current === 1 ? "day" : "days"}
                </span>
              </p>
              <p className="text-[12px] text-muted-foreground mt-1.5">Current active streak</p>
            </div>

            <div className="pt-3.5 border-t border-border flex items-baseline justify-between">
              <span className="text-[12px] text-muted-foreground">Projected</span>
              <span className="font-mono text-[14px] font-medium text-foreground tabular-nums">
                {projectedStreak.projected} {projectedStreak.projected === 1 ? "day" : "days"}
              </span>
            </div>
          </div>

          <div className="dub-card p-5 space-y-3.5">
            <div>
              <p className="text-[13px] font-medium text-muted-foreground">Avg. completion</p>
              <p className="mt-2 font-mono text-[28px] font-medium leading-none text-foreground tabular-nums">
                {avgTime}
                <span className="text-[14px] font-normal text-muted-foreground ml-1.5">hrs</span>
              </p>
            </div>
            <p className="text-[12px] text-muted-foreground pt-3.5 border-t border-border">
              Estimated from your recent goals and priority mix.
            </p>
          </div>
        </div>
      </div>

      {/* Pending / Carry-over goals — compact single line when empty */}
      <div className="dub-card overflow-hidden">
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-border last:border-b-0">
          <h3 className="text-[13px] font-medium text-foreground">Pending carry-over</h3>
          <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
            {unfinishedGoals.length === 0 ? "All caught up" : `${unfinishedGoals.length} open`}
          </span>
        </div>

        {unfinishedGoals.length > 0 && (
          <div className="divide-y divide-border">
            {unfinishedGoals.map((g) => (
              <div
                key={g.id}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0" strokeWidth={1.6} />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-foreground truncate">{g.title}</p>
                    <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                      {g.date} · {g.category} · {g.priority}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-border bg-muted/50 text-muted-foreground shrink-0">
                  Pending
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
