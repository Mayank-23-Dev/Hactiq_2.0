import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Layout } from "../Layout";
import { useApp, Goal, Priority } from "../../store";
import { 
  PlusCircle, Wand, Zap, Trash2, Edit2, 
  CheckCircle, Circle, StickyNote, ArrowRight,
  Bot, Mic, MicOff, AlertTriangle, Sparkles, Repeat,
  ArrowLeft, CheckSquare, Square, X, Calendar as CalendarIcon, Clock,
  Sliders, Gauge, Minus, Plus
} from "lucide-react";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { 
  parseNLGoal, autoTagGoal, generateBriefing, 
  predictStreakBreak, generateReflection 
} from "../../../lib/groq";
import { isAIConfigured } from "../../../lib/ai";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { EditGoalDialog } from "./EditGoalDialog";

import { PriorityBadge } from "./Shared";

export function GoalTracker() {
  const { 
    goals, addGoal, toggleGoal, deleteGoal, updateGoal, updateGoalProgress,
    dailyMetadata, templates, addTemplate,
    groqApiKey, aiFeaturesConfig, customConfig
  } = useApp();

  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [notes, setNotes] = useState("");

  // Initialize with custom defaults
  useEffect(() => {
    if (!category && customConfig.categories.length > 0) {
      setCategory(customConfig.categories[0].id);
    }
    if (!priority && customConfig.priorities.length > 0) {
      setPriority(customConfig.priorities[0].id);
    }
  }, [customConfig, category, priority]);
  
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [checkedPickerItems, setCheckedPickerItems] = useState<Record<string, boolean>>({});
  const [isParsing, setIsParsing] = useState(false);
  const [isCategorizing, setIsCategorizing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [briefing, setBriefing] = useState<string | null>(null);
  const [isLoadingBriefing, setIsLoadingBriefing] = useState(false);
  const [streakRisk, setStreakRisk] = useState<number | null>(null);
  const [dateOption, setDateOption] = useState<"today" | "tomorrow" | "custom">("today");
  const [customDate, setCustomDate] = useState("");
  const [showNotesInput, setShowNotesInput] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todaysGoals = goals.filter(g => g.date === todayStr);
  const metadata = dailyMetadata[todayStr] || {};

  // Speech Recognition Setup
  const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const recognition = SpeechRecognition ? new SpeechRecognition() : null;

  if (recognition) {
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setTitle(transcript);
      if (groqApiKey && aiFeaturesConfig.naturalLanguageEntry) {
        handleParseNL(transcript);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
  }

  const toggleListen = () => {
    if (!recognition) {
      toast.error("Voice entry is not supported in this browser.");
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      recognition.start();
      setIsListening(true);
      toast.info("Listening...");
    }
  };

  useEffect(() => {
    if (groqApiKey && aiFeaturesConfig.dailyBriefing) {
      const fetchBriefing = async () => {
        setIsLoadingBriefing(true);
        try {
          const recentGoals = goals.filter(g => g.date >= format(subDays(new Date(), 7), "yyyy-MM-dd"));
          const b = await generateBriefing(recentGoals, dailyMetadata, groqApiKey);
          setBriefing(b);
        } catch (e) {
          console.error("Failed to generate briefing", e);
        } finally {
          setIsLoadingBriefing(false);
        }
      };
      fetchBriefing();
    }

    if (groqApiKey && aiFeaturesConfig.predictiveAlert) {
      const fetchRisk = async () => {
        try {
          const recentGoals = goals.filter(g => g.date >= format(subDays(new Date(), 30), "yyyy-MM-dd"));
          const risk = await predictStreakBreak(recentGoals, metadata.energy || "medium", groqApiKey);
          setStreakRisk(risk);
        } catch (e) {
          console.error("Failed to predict risk", e);
        }
      };
      if (metadata.energy) fetchRisk();
    }
  }, [groqApiKey, aiFeaturesConfig.dailyBriefing, aiFeaturesConfig.predictiveAlert, metadata.energy]);

  const matchOptionId = (
    raw: string,
    options: { id: string; name: string }[]
  ): { id: string; name: string } | null => {
    const target = (raw || "").trim().toLowerCase();
    if (!target) return null;
    return (
      options.find(
        (o) => o.id.toLowerCase() === target || o.name.toLowerCase() === target
      ) ||
      options.find(
        (o) => target.includes(o.name.toLowerCase()) || o.name.toLowerCase().includes(target)
      ) ||
      null
    );
  };

  const handleParseNL = async (text: string) => {
    if (!isAIConfigured(groqApiKey)) return toast.error("Configure an AI provider in Settings → AI Coach");
    setIsParsing(true);
    try {
      const parsed = await parseNLGoal(text, groqApiKey);
      setTitle(parsed.title);
      const matchedCat = matchOptionId(parsed.category, customConfig.categories);
      if (matchedCat) setCategory(matchedCat.id);
      const matchedPrio = matchOptionId(parsed.priority, customConfig.priorities);
      if (matchedPrio) setPriority(matchedPrio.id);
      toast.success("Goal parsed with AI");
    } catch (e: any) {
      toast.error(e.message || "Failed to parse goal");
    } finally {
      setIsParsing(false);
    }
  };

  const handleSuggestCategory = async () => {
    if (!isAIConfigured(groqApiKey)) return toast.error("Configure an AI provider in Settings → AI Coach");
    if (!title.trim()) return toast.error("Enter a goal first");
    setIsCategorizing(true);
    try {
      const result = await autoTagGoal(
        title,
        customConfig.categories.map((c) => c.name),
        customConfig.priorities.map((p) => p.name),
        groqApiKey
      );
      if (result.title) setTitle(result.title);
      const matchedCat = matchOptionId(result.category, customConfig.categories);
      if (matchedCat) setCategory(matchedCat.id);
      const matchedPrio = matchOptionId(result.priority, customConfig.priorities);
      if (matchedPrio) setPriority(matchedPrio.id);
      toast.success(
        matchedCat
          ? `Refined & tagged as ${matchedCat.name}`
          : "Goal refined with AI"
      );
    } catch (e: any) {
      toast.error(e.message || "Failed to auto-tag goal");
    } finally {
      setIsCategorizing(false);
    }
  };

  const handleToggleGoal = async (goal: Goal) => {
    const isNowCompleted = !goal.completed;
    toggleGoal(goal.id);

    if (isNowCompleted && groqApiKey) {
      // 5. Auto-Reflection
      if (aiFeaturesConfig.autoReflection && !goal.notes) {
        toast.promise(generateReflection(goal.title, groqApiKey), {
          loading: "AI generating reflection...",
          success: (ref) => {
            updateGoal(goal.id, { notes: ref });
            return "Reflection added!";
          },
          error: "Failed to generate reflection"
        });
      }

      // 7. Smart Template Generation (Check if completed 3 times)
      if (aiFeaturesConfig.smartTemplates) {
        const similarCompleted = goals.filter(g => g.title.toLowerCase() === goal.title.toLowerCase() && g.completed).length;
        // Since toggleGoal updates state async, add 1 to count the current completion
        if (similarCompleted + 1 === 3) {
          const tExists = templates.some(t => t.name.toLowerCase() === goal.title.toLowerCase());
          if (!tExists) {
            toast("Recurring goal detected!", {
              description: `You've completed "${goal.title}" 3 times. Create a template?`,
              action: {
                label: "Create Template",
                onClick: () => {
                  addTemplate(goal.title, "Automatically generated from your recurring tasks.", [
                    { title: goal.title, category: goal.category, priority: goal.priority, notes: "" }
                  ]);
                  toast.success("Template created!");
                }
              }
            });
          }
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    let targetDate = todayStr;
    if (dateOption === "tomorrow") {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      targetDate = format(tomorrow, "yyyy-MM-dd");
    } else if (dateOption === "custom" && customDate) {
      targetDate = customDate;
    }

    addGoal({
      title,
      category,
      priority,
      notes,
      completed: false,
      date: targetDate,
      status: "todo"
    });
    setTitle("");
    setNotes("");
    setDateOption("today");
    setCustomDate("");
    toast.success("Goal added!");
  };

  const handleOpenTemplatePicker = () => {
    setSelectedTemplateId(null);
    setCheckedPickerItems({});
    setShowTemplatePicker(true);
  };

  const handleImportSelectedGoals = () => {
    if (!selectedTemplateId) return;
    const t = templates.find(x => x.id === selectedTemplateId);
    if (!t || !t.items) return;

    if (t.dueDate) {
      const isExpired = new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now();
      if (isExpired) {
        toast.error(`Template "${t.name}" expired on ${t.dueDate} and cannot be added.`);
        return;
      }
    }

    const itemsToAdd = t.items.filter(item => checkedPickerItems[item.id] !== false);
    if (itemsToAdd.length === 0) {
      toast.error("No goals selected to add");
      return;
    }

    const todayStr = format(new Date(), "yyyy-MM-dd");
    itemsToAdd.forEach(item => {
      addGoal({
        title: item.title,
        category: item.category,
        priority: item.priority as Priority,
        notes: item.notes,
        completed: false,
        date: todayStr,
        status: "todo",
        startValue: item.startValue,
        targetValue: item.targetValue,
        currentValue: item.startValue ?? 0,
        unit: item.unit,
        precision: item.precision
      });
    });

    toast.success(`Added ${itemsToAdd.length} goal(s) to Today`);
    setShowTemplatePicker(false);
    setSelectedTemplateId(null);
    setCheckedPickerItems({});
  };

  const completedGoals = todaysGoals.filter(g => g.completed);
  const pendingGoals = todaysGoals.filter(g => !g.completed);
  const completedCount = completedGoals.length;
  const rate = todaysGoals.length > 0 ? Math.round((completedCount / todaysGoals.length) * 100) : 0;

  const renderGoalRow = (goal: Goal) => {
    const hasMetric = goal.targetValue !== undefined && goal.targetValue > (goal.startValue ?? 0);
    const start = goal.startValue ?? 0;
    const target = goal.targetValue ?? 10;
    const current = goal.currentValue ?? start;
    const step = goal.precision ?? 1;
    const unit = goal.unit || "";
    const percentage = Math.min(100, Math.max(0, Math.round(((current - start) / (target - start)) * 100)));

    return (
      <div
        key={goal.id}
        className="group flex flex-col px-4 sm:px-5 py-3.5 hover:bg-muted/25 transition-colors gap-2.5 min-w-0"
      >
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => handleToggleGoal(goal)}
              className="mt-0.5 shrink-0 cursor-pointer"
              title={goal.completed ? "Mark incomplete" : "Mark complete"}
            >
              {goal.completed ? (
                <CheckCircle size={17} className="text-[#16a34a]" strokeWidth={1.8} />
              ) : (
                <Circle size={17} className="text-muted-foreground hover:text-foreground transition-colors" strokeWidth={1.6} />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <p
                className={`text-[14px] leading-snug break-words ${
                  goal.completed ? "line-through text-muted-foreground" : "text-foreground font-medium"
                }`}
              >
                {goal.title}
              </p>
              {goal.notes && !goal.completed && (
                <p className="text-[12px] text-muted-foreground mt-0.5 line-clamp-1">
                  {goal.notes}
                </p>
              )}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <PriorityBadge priorityId={goal.priority} customConfig={customConfig} />
                <span className="text-[11px] text-muted-foreground">{goal.category}</span>
                {goal.streakId && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-border bg-muted/40 text-muted-foreground font-medium inline-flex items-center gap-1">
                    <Repeat size={9} strokeWidth={1.6} /> Habit
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              onClick={() => setEditingGoal(goal)}
              className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted rounded-[6px] cursor-pointer"
              title="Edit goal"
            >
              <Edit2 size={13} strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => deleteGoal(goal.id)}
              className="w-7 h-7 flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] cursor-pointer"
              title="Delete goal"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* Quantitative metric slider */}
        {hasMetric && (
          <div className="ml-7 pt-2 border-t border-border/60 space-y-1.5">
            <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
              <span className="text-foreground">
                {current} <span className="text-muted-foreground">/ {target} {unit}</span>
              </span>
              <span className={percentage >= 100 ? "text-[#16a34a]" : "text-muted-foreground"}>
                {percentage}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(start, Math.round((current - step) * 1000) / 1000);
                  updateGoalProgress(goal.id, next);
                }}
                disabled={goal.completed || current <= start}
                className="p-1 rounded-[6px] border border-border bg-card hover:bg-muted text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
              >
                <Minus size={11} />
              </button>
              <Slider
                value={[current]}
                min={start}
                max={target}
                step={step}
                onValueChange={(vals) => updateGoalProgress(goal.id, vals[0])}
                disabled={goal.completed}
                className="flex-1 py-1"
              />
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(target, Math.round((current + step) * 1000) / 1000);
                  updateGoalProgress(goal.id, next);
                }}
                disabled={goal.completed || current >= target}
                className="p-1 rounded-[6px] border border-border bg-card hover:bg-muted text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
              >
                <Plus size={11} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <Layout title="Today">
      <div className="max-w-[780px] mx-auto px-5 sm:px-8 py-8 space-y-5">
        {/* Clean Header */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display-heading text-[28px] leading-[1.15] text-foreground">
                Today
              </h1>
              <p className="text-[12px] font-mono text-muted-foreground mt-1">
                {format(new Date(), "EEEE, MMM d, yyyy")}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="h-8 px-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card text-[12px] font-mono text-muted-foreground tabular-nums">
                <span className={rate === 100 && todaysGoals.length > 0 ? "text-[#16a34a] font-medium" : "text-foreground"}>
                  {completedCount}/{todaysGoals.length}
                </span>
                <span>done</span>
                {todaysGoals.length > 0 && (
                  <>
                    <span className="opacity-40">·</span>
                    <span>{rate}%</span>
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={handleOpenTemplatePicker}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
              >
                <Wand size={13} strokeWidth={1.6} />
                Import plan
              </button>
            </div>
          </div>

          {/* Subtle full-width daily completion hairline bar */}
          {todaysGoals.length > 0 && (
            <div className="h-[2px] w-full rounded-full bg-border overflow-hidden">
              <div
                className="h-full bg-[#16a34a] transition-all duration-500 rounded-full"
                style={{ width: `${rate}%` }}
              />
            </div>
          )}
        </div>

        {/* Streak Risk Alert */}
        {streakRisk !== null && streakRisk > 70 && (
          <div className="dub-card px-4 py-3 border-destructive/30 bg-destructive/5 flex items-start gap-2.5">
            <AlertTriangle className="text-destructive w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.6} />
            <p className="text-[12px] text-foreground/90 leading-relaxed">
              <strong className="font-medium text-destructive">Streak risk ({streakRisk}%):</strong>{" "}
              Consider keeping today&apos;s list lighter to protect your streak.
            </p>
          </div>
        )}

        {/* Inline Quick-Capture Composer (Linear / Things 3 / Wispr Flow style) */}
        <form onSubmit={handleSubmit} className="dub-card overflow-hidden relative">
          {isParsing && (
            <div className="absolute inset-0 bg-card/85 z-10 flex items-center justify-center">
              <span className="flex items-center gap-2 text-[12px] text-foreground font-medium">
                <Sparkles className="animate-spin w-3.5 h-3.5" /> Parsing with AI...
              </span>
            </div>
          )}

          <div className="flex items-center gap-2.5 px-4 py-3">
            <Plus className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.8} />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a goal for today... (Press Enter)"
              className="flex-1 min-w-0 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground outline-none"
            />
            <button
              type="submit"
              disabled={!title.trim()}
              className="h-7 px-3 rounded-[6px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0 disabled:opacity-30"
            >
              Add
            </button>
          </div>

          {showNotesInput && (
            <div className="px-4 pb-3">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Optional note or context..."
                className="w-full px-3 py-2 text-[12px] bg-background border border-border rounded-[8px] outline-none focus:border-foreground/50 resize-none text-foreground placeholder:text-muted-foreground"
              />
            </div>
          )}

          {/* Compact Meta Toolbar */}
          <div className="px-3.5 py-2 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="h-7 w-auto min-w-[96px] gap-1.5 rounded-full border-border bg-card px-2.5 text-[11px] font-medium">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {customConfig.categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="h-7 w-auto min-w-[82px] gap-1.5 rounded-full border-border bg-card px-2.5 text-[11px] font-medium">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  {customConfig.priorities.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={dateOption} onValueChange={(val: any) => setDateOption(val)}>
                <SelectTrigger className="h-7 w-auto min-w-[104px] gap-1.5 rounded-full border-border bg-card px-2.5 text-[11px] font-medium">
                  <SelectValue placeholder="Date" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="tomorrow">Tomorrow</SelectItem>
                  <SelectItem value="custom">Pick date...</SelectItem>
                </SelectContent>
              </Select>

              {dateOption === "custom" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-card hover:bg-muted text-[11px] font-mono text-foreground cursor-pointer"
                    >
                      <CalendarIcon className="h-3 w-3 text-muted-foreground" strokeWidth={1.6} />
                      {customDate ? format(new Date(customDate + "T00:00:00"), "MMM d") : "Choose"}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customDate ? new Date(customDate + "T00:00:00") : undefined}
                      onSelect={(date) => {
                        if (date) setCustomDate(format(date, "yyyy-MM-dd"));
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              )}

              <button
                type="button"
                onClick={() => setShowNotesInput((v) => !v)}
                className={`h-7 px-2.5 inline-flex items-center gap-1 rounded-full border text-[11px] font-medium transition-colors cursor-pointer ${
                  showNotesInput || notes
                    ? "border-foreground/30 bg-card text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <StickyNote size={11} strokeWidth={1.6} />
                Note
              </button>
            </div>

            <div className="flex items-center gap-1">
              {aiFeaturesConfig.autoCategorization && (
                <button
                  type="button"
                  onClick={handleSuggestCategory}
                  disabled={isCategorizing || !title.trim()}
                  className="h-7 px-2 rounded-full text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 transition-colors cursor-pointer"
                >
                  {isCategorizing ? "..." : "Auto-tag"}
                </button>
              )}
              {aiFeaturesConfig.naturalLanguageEntry && (
                <button
                  type="button"
                  onClick={() => handleParseNL(title)}
                  disabled={!title.trim() || isParsing}
                  className="h-7 px-2 rounded-full text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 transition-colors cursor-pointer"
                >
                  Parse AI
                </button>
              )}
              {aiFeaturesConfig.voiceEntry && (
                <button
                  type="button"
                  onClick={toggleListen}
                  className={`h-7 px-2 inline-flex items-center gap-1 rounded-full text-[11px] transition-colors cursor-pointer ${
                    isListening
                      ? "bg-destructive/10 text-destructive"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {isListening ? <Mic size={11} /> : <MicOff size={11} />}
                  Voice
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Daily Goals List */}
        {todaysGoals.length === 0 ? (
          <div className="dub-card py-14 px-6 text-center space-y-2.5">
            <p className="text-[14px] font-medium text-foreground">Nothing planned for today yet</p>
            <p className="text-[12px] text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Type a goal above and press <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-[11px] text-foreground">Enter</kbd>, or pull items straight from a monthly plan.
            </p>
            <button
              type="button"
              onClick={handleOpenTemplatePicker}
              className="mt-2 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              <Wand size={13} strokeWidth={1.6} />
              Import from Goals plan
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Open goals */}
            {pendingGoals.length > 0 && (
              <div className="dub-card overflow-hidden">
                <div className="divide-y divide-border">
                  {pendingGoals.map(renderGoalRow)}
                </div>
              </div>
            )}

            {/* Completed goals (collapsible) */}
            {completedGoals.length > 0 && (
              <div className="dub-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCompleted((v) => !v)}
                  className="w-full px-4 sm:px-5 py-2.5 flex items-center justify-between text-[12px] text-muted-foreground hover:text-foreground hover:bg-muted/20 transition-colors cursor-pointer"
                >
                  <span className="font-medium">Completed</span>
                  <span className="font-mono tabular-nums">{completedGoals.length}</span>
                </button>
                {showCompleted && (
                  <div className="divide-y divide-border border-t border-border">
                    {completedGoals.map(renderGoalRow)}
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] font-mono text-muted-foreground px-1">
              {pendingGoals.length === 0
                ? "All goals completed for today."
                : `${pendingGoals.length} remaining · ${pendingGoals.filter(g => (g.priority || "").toLowerCase() === "high").length} high priority`}
            </p>
          </div>
        )}

        {/* Daily AI Briefing */}
        {isLoadingBriefing ? (
          <div className="dub-card p-4 animate-pulse flex items-center gap-3">
            <Bot size={16} className="text-muted-foreground shrink-0" strokeWidth={1.6} />
            <div className="h-3 bg-muted rounded w-2/3" />
          </div>
        ) : briefing ? (
          <div className="dub-card px-4 py-3.5 flex items-start gap-3">
            <Bot size={16} className="text-muted-foreground shrink-0 mt-0.5" strokeWidth={1.6} />
            <div className="space-y-0.5">
              <p className="text-[12px] font-medium text-foreground">Daily briefing</p>
              <p className="text-[12px] text-muted-foreground leading-relaxed">{briefing}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Template Picker Modal */}
      {showTemplatePicker && (() => {
        if (!selectedTemplateId) {
          return createPortal(
            <div className="fixed inset-0 bg-black/25 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <div className="bg-card rounded-2xl shadow-2xl max-w-2xl lg:max-w-3xl w-full p-6 sm:p-7 border border-border flex flex-col max-h-[85vh]">
                <div className="flex justify-between items-center mb-4 shrink-0">
                  <div>
                    <h2 className="text-xl font-bold text-foreground">Select Template</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Choose a routine template to preview and add goals to today</p>
                  </div>
                  <button 
                    onClick={() => setShowTemplatePicker(false)}
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition"
                  >
                    <X size={20} />
                  </button>
                </div>
                
                <div className="space-y-3 overflow-y-auto pr-1 flex-1">
                  {templates.length === 0 ? (
                    <p className="text-muted-foreground italic text-center py-8">
                      No templates available. Create one in Templates view.
                    </p>
                  ) : (
                    templates.map(t => {
                      const isExpired = t.dueDate ? new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now() : false;
                      return (
                        <button 
                          key={t.id} 
                          onClick={() => {
                            setSelectedTemplateId(t.id);
                            const initialChecks: Record<string, boolean> = {};
                            (t.items || []).forEach(item => {
                              initialChecks[item.id] = true;
                            });
                            setCheckedPickerItems(initialChecks);
                          }}
                          className={`w-full text-left p-4 hover:bg-accent border rounded-xl transition flex flex-col gap-1 cursor-pointer ${
                            isExpired ? "border-red-500/20 bg-red-500/[0.02]" : "border-border"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-foreground">{t.name}</span>
                            {t.dueDate && (
                              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                                isExpired ? "bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30" : "bg-primary/10 text-primary border border-primary/20"
                              }`}>
                                <Clock size={11} />
                                {isExpired ? `Expired (${t.dueDate})` : `Due ${t.dueDate}`}
                              </span>
                            )}
                          </div>
                          {t.description && (
                            <div className="text-xs text-muted-foreground line-clamp-1">{t.description}</div>
                          )}
                          <div className="text-[10px] text-primary/80 font-bold bg-primary/5 border border-primary/10 rounded px-1.5 py-0.5 mt-2 self-start uppercase tracking-wider">
                            {(t.items || []).length} {(t.items || []).length === 1 ? "goal" : "goals"}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <button 
                  onClick={() => setShowTemplatePicker(false)}
                  className="mt-4 w-full py-2.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-lg transition cursor-pointer font-semibold text-sm"
                >
                  Close
                </button>
              </div>
            </div>,
            document.body
          );
        } else {
          const t = templates.find(x => x.id === selectedTemplateId);
          if (!t) {
            setSelectedTemplateId(null);
            return null;
          }
          const isExpired = t.dueDate ? new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now() : false;

          return createPortal(
            <div className="fixed inset-0 bg-black/25 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <div className="bg-card rounded-2xl shadow-2xl max-w-3xl lg:max-w-4xl w-full p-6 sm:p-8 border border-border flex flex-col max-h-[88vh]">
                <div className="flex items-center gap-3 mb-3 shrink-0">
                  <button 
                    onClick={() => setSelectedTemplateId(null)}
                    className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition cursor-pointer"
                    title="Back to templates list"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <h2 className="text-xl sm:text-2xl font-black text-foreground truncate">{t.name}</h2>
                      {t.dueDate && (
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 shrink-0 ${
                          isExpired ? "bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30" : "bg-primary/10 text-primary border border-primary/20"
                        }`}>
                          <Clock size={12} />
                          {isExpired ? `Expired: ${t.dueDate}` : `Due: ${t.dueDate}`}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">Preview and select the quantitative goals you want to add to today's schedule</p>
                  </div>
                </div>

                {isExpired && (
                  <div className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 p-3 rounded-xl mb-3 shrink-0">
                    This template expired on {t.dueDate} and can no longer be added to your daily goals.
                  </div>
                )}

                {t.description && (
                  <p className="text-xs text-muted-foreground mb-4 bg-muted/40 p-3 rounded-xl border border-border/40 shrink-0">
                    {t.description}
                  </p>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto pr-1 flex-1 [scrollbar-width:thin]">
                  {(t.items || []).map(item => {
                    const isChecked = checkedPickerItems[item.id] !== false;
                    const hasMetric = item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
                    return (
                      <div 
                        key={item.id} 
                        onClick={() => {
                          setCheckedPickerItems(prev => ({
                            ...prev,
                            [item.id]: !isChecked
                          }));
                        }}
                        className={`flex items-start gap-3 p-4 rounded-xl border transition cursor-pointer select-none ${
                          isChecked 
                            ? "bg-muted/30 border-primary/30 shadow-xs" 
                            : "bg-muted/10 border-border/40 opacity-60"
                        }`}
                      >
                        <div className="mt-0.5 text-muted-foreground hover:text-foreground shrink-0">
                          {isChecked ? (
                            <CheckSquare size={18} className="text-primary fill-primary/10" />
                          ) : (
                            <Square size={18} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-bold text-foreground truncate ${!isChecked ? "line-through opacity-50" : ""}`}>
                            {item.title}
                          </p>
                          <div className="flex gap-1.5 items-center mt-1.5 flex-wrap">
                            <PriorityBadge priorityId={item.priority as any} customConfig={customConfig} />
                            <span className="text-[10px] px-1.5 py-0.5 bg-background text-muted-foreground rounded-md uppercase font-bold border border-border/80">
                              {item.category}
                            </span>
                            {hasMetric && (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-primary/10 text-primary font-bold flex items-center gap-1 border border-primary/20">
                                <Gauge size={10} />
                                {item.startValue ?? 0} → {item.targetValue} {item.unit || ""} (±{item.precision ?? 1})
                              </span>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-[11px] text-muted-foreground italic mt-1.5 line-clamp-2">{item.notes}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3 mt-5 pt-3 border-t border-border/40 shrink-0">
                  <button 
                    onClick={() => setSelectedTemplateId(null)}
                    className="py-2.5 px-5 bg-secondary text-secondary-foreground hover:bg-secondary/80 rounded-xl transition cursor-pointer font-bold text-xs"
                  >
                    Back
                  </button>
                  <button 
                    onClick={handleImportSelectedGoals}
                    disabled={isExpired}
                    className={`flex-1 py-2.5 px-6 rounded-xl transition cursor-pointer font-extrabold text-xs shadow-sm ${
                      isExpired
                        ? "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
                        : "bg-primary text-primary-foreground hover:bg-primary/95 shadow-primary/20"
                    }`}
                  >
                    {isExpired ? `Expired (${t.dueDate}) - Cannot Add` : `Add Selected Goals (${(t.items || []).filter(item => checkedPickerItems[item.id] !== false).length})`}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        }
      })()}
      <EditGoalDialog 
        goal={editingGoal} 
        open={!!editingGoal} 
        onOpenChange={(open) => !open && setEditingGoal(null)} 
      />
    </Layout>
  );
}
