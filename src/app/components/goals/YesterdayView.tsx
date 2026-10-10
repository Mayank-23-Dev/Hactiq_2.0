import React, { useState } from "react";
import { Layout } from "../Layout";
import { useApp, Priority, Goal } from "../../store";
import { Trash2, CheckCircle, Circle, ArrowRight, Calendar, StickyNote, Bot, Sparkles, Edit2, ChevronLeft, ChevronRight, BarChart3, History } from "lucide-react";
import { toast } from "sonner";
import { format, subDays, subMonths } from "date-fns";
import { suggestReschedule } from "../../../lib/groq";
import { EditGoalDialog } from "./EditGoalDialog";
import { PriorityBadge } from "./Shared";
import { Calendar as ShadcnCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function YesterdayView() {
  const { goals, toggleGoal, deleteGoal, carryForwardGoal, addGoal, groqApiKey, aiFeaturesConfig, dailyMetadata, customConfig } = useApp();
  const [loadingSuggestion, setLoadingSuggestion] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [reviewDate, setReviewDate] = useState<Date>(() => subDays(new Date(), 1));
  
  const thirteenMonthsAgo = React.useMemo(() => {
    const d = subMonths(new Date(), 13);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const isAtMinDay = reviewDate <= thirteenMonthsAgo;

  const reviewDateStr = format(reviewDate, "yyyy-MM-dd");
  const yesterdayGoals = goals.filter(g => g && g.date === reviewDateStr);
  const uncompleted = yesterdayGoals.filter(g => g && !g.completed);

  const prevDay = () => {
    setReviewDate(prev => {
      const prevVal = subDays(prev, 1);
      if (prevVal < thirteenMonthsAgo) {
        toast.info("Data is only retained and visible for the last 13 months.");
        return prev;
      }
      return prevVal;
    });
  };
  const nextDay = () => {
    const today = new Date();
    const nextVal = subDays(reviewDate, -1);
    if (nextVal < today) {
      setReviewDate(nextVal);
    } else {
      toast.info("Cannot review future days!");
    }
  };

  const carryForwardToDate = (goalId: string, dateStr: string, destLabel: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (goal) {
      addGoal({
        title: goal.title,
        category: goal.category,
        priority: goal.priority,
        date: dateStr,
        notes: goal.notes || "",
        streakId: goal.streakId || "",
        status: "todo",
        completed: false
      });
      toast.success(`Carried forward to ${destLabel}!`);
    }
  };

  const carryForwardAllToDate = (dateStr: string, destLabel: string) => {
    uncompleted.forEach(g => {
      carryForwardToDate(g.id, dateStr, destLabel);
    });
    toast.success(`All uncompleted goals carried forward to ${destLabel}!`);
  };

  const handleAiSuggest = async (goalTitle: string, id: string) => {
    if (!groqApiKey) return toast.error("Groq API key required");
    setLoadingSuggestion(id);
    try {
      const recentEnergy = dailyMetadata[reviewDateStr]?.energy || "medium";
      const suggestion = await suggestReschedule(goalTitle, recentEnergy, groqApiKey);
      
      const todayStr = format(new Date(), "yyyy-MM-dd");
      toast("AI Suggestion", {
        description: suggestion,
        icon: <Bot className="text-primary" />,
        action: {
          label: "Carry Forward (Today)",
          onClick: () => carryForwardToDate(id, todayStr, "today")
        }
      });
    } catch (e: any) {
      toast.error("Failed to get suggestion: " + e.message);
    } finally {
      setLoadingSuggestion(null);
    }
  };

  const completed = yesterdayGoals.filter(g => g && g.completed);
  const completionRate = yesterdayGoals.length > 0 ? Math.round((completed.length / yesterdayGoals.length) * 100) : 0;

  return (
    <Layout title="Reflection & Review">
      <div className="p-6 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
        {/* Header Block */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-border/30 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="p-3 rounded-2xl bg-primary/10 text-primary shrink-0 self-start sm:self-auto shadow-[0_8px_30px_rgba(99,102,241,0.06)]">
              <History size={26} />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-foreground flex items-center gap-2">
                Reflection & Review
              </h1>
              <p className="text-sm text-muted-foreground mt-1 font-medium">
                Evaluate historical targets, capture unfinished tasks, and reflect on daily output.
              </p>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            {/* Day Selector Pill */}
            <div className="flex items-center gap-2 bg-muted/30 border border-border/40 p-1.5 rounded-2xl select-none w-full sm:w-auto justify-between">
              <button 
                onClick={prevDay} 
                disabled={isAtMinDay}
                className={`p-2 rounded-xl transition ${isAtMinDay ? "opacity-30 cursor-not-allowed text-muted-foreground/40" : "hover:bg-accent text-muted-foreground hover:text-foreground cursor-pointer"}`}
                title={isAtMinDay ? "13-month data retention limit reached" : "Previous Day"}
              >
                <ChevronLeft size={16} />
              </button>
              <Popover>
                <PopoverTrigger asChild>
                  <button className="bg-transparent text-xs text-foreground font-bold text-center border-0 outline-none w-28 cursor-pointer hover:underline truncate">
                    {format(reviewDate, "MMM d, yyyy")}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="center">
                  <ShadcnCalendar
                    mode="single"
                    selected={reviewDate}
                    fromDate={thirteenMonthsAgo}
                    toDate={subDays(new Date(), 1)}
                    onSelect={(date) => {
                      if (date) {
                        setReviewDate(date);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <button 
                onClick={nextDay} 
                className="p-2 hover:bg-accent rounded-xl transition text-muted-foreground hover:text-foreground cursor-pointer"
                title="Next Day"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {uncompleted.length > 0 && (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => carryForwardAllToDate(format(new Date(), "yyyy-MM-dd"), "today")}
                  className="bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto"
                >
                  <ArrowRight size={14} /> Carry All to Today
                </button>
                <button 
                  onClick={() => carryForwardAllToDate(format(subDays(new Date(), -1), "yyyy-MM-dd"), "tomorrow")}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto"
                >
                  <Calendar size={14} /> Carry All to Tomorrow
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Day Stats Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-card/70 border border-border backdrop-blur-md p-6 rounded-2xl flex items-center justify-between shadow-xl hover:-translate-y-0.5 hover:border-blue-500/40 hover:shadow-[0_8px_30px_rgba(59,130,246,0.12)] transition-all duration-300">
            <div>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Total Goals</span>
              <h3 className="text-3xl font-black text-foreground mt-1">{yesterdayGoals.length}</h3>
            </div>
            <div className="p-3 rounded-xl bg-muted text-muted-foreground"><Calendar size={18} /></div>
          </div>
          
          <div className="bg-card/70 border border-border backdrop-blur-md p-6 rounded-2xl flex items-center justify-between shadow-xl hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-[0_8px_30px_rgba(16,185,129,0.12)] transition-all duration-300">
            <div>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Accomplished</span>
              <h3 className="text-3xl font-black text-emerald-500 mt-1">{completed.length}</h3>
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500"><CheckCircle size={18} /></div>
          </div>

          <div className="bg-card/70 border border-border backdrop-blur-md p-6 rounded-2xl flex items-center justify-between shadow-xl hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_8px_30px_rgba(99,102,241,0.12)] transition-all duration-300">
            <div>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Completion Rate</span>
              <h3 className="text-3xl font-black text-primary mt-1">{completionRate}%</h3>
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary"><BarChart3 size={18} /></div>
          </div>
        </div>

        {/* Main Columns Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Uncompleted Goals Column */}
          <div className="lg:col-span-7">
            <div className="bg-card/75 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl hover:border-amber-500/30 hover:shadow-[0_8px_30px_rgba(245,158,11,0.05)] transition-all duration-300 min-h-[400px]">
              <div className="flex justify-between items-center mb-6 pb-3 border-b border-border/20">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                  Unresolved Targets ({uncompleted.length})
                </h2>
                <span className="text-[11px] text-muted-foreground font-medium">Carry forward or delete</span>
              </div>
              
              <div className="space-y-3">
                {uncompleted.length === 0 ? (
                  <div className="text-center py-24 text-muted-foreground italic text-sm">
                    No unresolved goals found for this date.
                  </div>
                ) : (
                  uncompleted.map(goal => (
                    <div 
                      key={goal.id} 
                      className="group flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-border hover:border-amber-500/30 hover:bg-amber-500/[0.01] transition duration-200 gap-4 min-w-0"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button onClick={() => toggleGoal(goal.id)} className="text-muted-foreground hover:text-primary transition shrink-0 mt-0.5">
                          <Circle size={18} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-foreground text-sm truncate" title={goal.title}>{goal.title}</h3>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <PriorityBadge priorityId={goal.priority} customConfig={customConfig} />
                            <span className="text-[9px] text-muted-foreground font-bold uppercase bg-muted px-1.5 py-0.5 rounded tracking-wider">
                              {goal.category}
                            </span>
                            {goal.notes && <StickyNote size={11} className="text-muted-foreground" title={goal.notes} />}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0 flex-wrap">
                        {aiFeaturesConfig.smartRescheduling && (
                          <button 
                            onClick={() => handleAiSuggest(goal.title, goal.id)}
                            disabled={loadingSuggestion === goal.id}
                            className="px-2 py-1 text-[10px] bg-violet-500/10 text-violet-500 hover:bg-violet-500/20 rounded-lg flex items-center gap-1 disabled:opacity-50 cursor-pointer font-bold transition"
                            title="Get AI Suggestion"
                          >
                            {loadingSuggestion === goal.id ? <Sparkles className="animate-spin" size={11} /> : <Bot size={11} />}
                            AI Suggest
                          </button>
                        )}
                        <button 
                          onClick={() => carryForwardToDate(goal.id, format(new Date(), "yyyy-MM-dd"), "today")}
                          className="px-2.5 py-1 text-[10px] bg-primary/10 text-primary hover:bg-primary/20 rounded-lg flex items-center gap-1 font-bold transition cursor-pointer"
                          title="Carry Forward to Today"
                        >
                          <ArrowRight size={11} />
                          Today
                        </button>
                        <button 
                          onClick={() => carryForwardToDate(goal.id, format(subDays(new Date(), -1), "yyyy-MM-dd"), "tomorrow")}
                          className="px-2.5 py-1 text-[10px] bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 rounded-lg flex items-center gap-1 font-bold transition cursor-pointer"
                          title="Carry Forward to Tomorrow"
                        >
                          <Calendar size={11} />
                          Tomorrow
                        </button>
                        
                        <div className="flex items-center border-l border-border/40 pl-1.5 ml-1 gap-1">
                          <button onClick={() => setEditingGoal(goal)} className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg cursor-pointer transition" title="Edit Goal">
                            <Edit2 size={13} />
                          </button>
                          <button onClick={() => deleteGoal(goal.id)} className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer transition" title="Delete Goal">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Completed Goals Column */}
          <div className="lg:col-span-5">
            <div className="bg-card/75 border border-border backdrop-blur-md rounded-2xl p-6 shadow-xl hover:border-emerald-500/30 hover:shadow-[0_8px_30px_rgba(16,185,129,0.05)] transition-all duration-300 min-h-[400px]">
              <div className="flex justify-between items-center mb-6 pb-3 border-b border-border/20">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  Completed Outputs ({completed.length})
                </h2>
                <span className="text-[11px] text-muted-foreground font-medium">Completed on this day</span>
              </div>
              
              <div className="space-y-2.5">
                {completed.length === 0 ? (
                  <div className="text-center py-24 text-muted-foreground italic text-sm">
                    No completed tasks on this date.
                  </div>
                ) : (
                  completed.map(goal => (
                    <div 
                      key={goal.id} 
                      className="flex items-center justify-between p-3.5 rounded-xl border border-border/40 bg-emerald-500/[0.01] hover:bg-emerald-500/[0.03] transition duration-200 gap-3 min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button onClick={() => toggleGoal(goal.id)} className="text-emerald-500 hover:text-muted-foreground transition shrink-0">
                          <CheckCircle size={18} className="fill-emerald-500/5" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-foreground/60 line-through truncate text-xs" title={goal.title}>{goal.title}</h3>
                          <span className="text-[8px] text-muted-foreground/60 font-bold uppercase tracking-wider mt-0.5 inline-block">
                            {goal.category}
                          </span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => setEditingGoal(goal)} className="p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg cursor-pointer transition" title="Edit Goal">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => deleteGoal(goal.id)} className="p-1 text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer transition" title="Delete Goal">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <EditGoalDialog 
        goal={editingGoal} 
        open={!!editingGoal} 
        onOpenChange={(open) => !open && setEditingGoal(null)} 
      />
    </Layout>
  );
}
