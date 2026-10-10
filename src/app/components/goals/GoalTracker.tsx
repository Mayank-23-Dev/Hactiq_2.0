import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Layout } from "../Layout";
import { useApp, Goal, Priority } from "../../store";
import { 
  PlusCircle, Wand, Activity, Zap, Trash2, Edit2, 
  CheckCircle, Circle, StickyNote, ArrowRight,
  Bot, Mic, MicOff, AlertTriangle, Sparkles, Repeat,
  ArrowLeft, CheckSquare, Square, X, Calendar as CalendarIcon, Clock,
  Sliders, Gauge, Minus, Plus
} from "lucide-react";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { 
  parseNLGoal, suggestCategory, generateBriefing, 
  predictStreakBreak, generateReflection 
} from "../../../lib/groq";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { EditGoalDialog } from "./EditGoalDialog";

import { PriorityBadge } from "./Shared";

export function GoalTracker() {
  const { 
    goals, addGoal, toggleGoal, deleteGoal, updateGoal, updateGoalProgress,
    dailyMetadata, setDayMetadata, templates, addTemplate,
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

  const applyPersona = (p: any) => {
    if (p.defaultCategoryId) setCategory(p.defaultCategoryId);
    if (p.defaultPriorityId) setPriority(p.defaultPriorityId);
    if (p.sampleGoalTitle) setTitle(p.sampleGoalTitle);
    toast.success(`${p.name} persona applied`);
  };
  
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

  const handleParseNL = async (text: string) => {
    if (!groqApiKey) return toast.error("Groq API key required for AI parsing");
    setIsParsing(true);
    try {
      const parsed = await parseNLGoal(text, groqApiKey);
      setTitle(parsed.title);
      setCategory(parsed.category as any);
      setPriority(parsed.priority as any);
      toast.success("Goal parsed with AI!");
    } catch (e: any) {
      toast.error("Failed to parse: " + e.message);
    } finally {
      setIsParsing(false);
    }
  };

  const handleSuggestCategory = async () => {
    if (!groqApiKey) return toast.error("Groq API key required");
    if (!title.trim()) return toast.error("Enter a title first");
    setIsCategorizing(true);
    try {
      const cat = await suggestCategory(title, groqApiKey);
      setCategory(cat as any);
      toast.success(`Categorized as ${cat}`);
    } catch (e: any) {
      toast.error("Failed to categorize: " + e.message);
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

  const completedCount = todaysGoals.filter(g => g.completed).length;
  const rate = todaysGoals.length > 0 ? Math.round((completedCount / todaysGoals.length) * 100) : 0;

  return (
    <Layout title="Tasks">
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground">Tasks</h1>
            <p className="text-muted-foreground font-medium">{format(new Date(), "EEEE, MMMM do, yyyy")}</p>
          </div>
          <div className="bg-primary/10 px-4 py-2 rounded-lg border border-primary/20">
            <span className="text-primary font-semibold">Today's Progress: {rate}%</span>
          </div>
        </div>

        {/* Persona Quick Start */}
        <div className="mb-8 overflow-x-auto pb-2">
          <div className="flex gap-2 min-w-max">
            {customConfig.personaTemplates.map(p => (
              <button
                key={p.id}
                onClick={() => applyPersona(p)}
                className="px-3 py-1.5 bg-card border border-border rounded-full text-xs font-semibold hover:bg-accent transition whitespace-nowrap"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* 10. Predictive Streak Alert */}
        {streakRisk !== null && streakRisk > 70 && (
          <div className="mb-6 p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-start gap-3">
            <AlertTriangle className="text-destructive shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-destructive">High Risk of Breaking Streak!</h3>
              <p className="text-sm text-destructive/80">
                AI predicts a {streakRisk}% chance you might miss your goals tomorrow based on your current energy levels and historical patterns. Consider setting lighter goals!
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Add Goal & Mood */}
          <div className="space-y-8">
            <div className="bg-card p-6 rounded-xl shadow-sm border border-border relative overflow-hidden">
              {isParsing && (
                <div className="absolute inset-0 bg-background/50 backdrop-blur-sm z-10 flex items-center justify-center">
                  <span className="flex items-center gap-2 text-primary font-medium">
                    <Sparkles className="animate-spin" size={16} /> Parsing with AI...
                  </span>
                </div>
              )}
              
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <PlusCircle className="text-primary" size={20} /> Add New Goal
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <div className="flex justify-between items-end mb-1">
                    <label className="block text-sm font-medium">Goal Title *</label>
                    <div className="flex gap-2">
                      {aiFeaturesConfig.naturalLanguageEntry && (
                        <button 
                          type="button" 
                          onClick={() => handleParseNL(title)}
                          disabled={!title.trim() || isParsing}
                          className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full hover:bg-primary/20 transition disabled:opacity-50"
                        >
                          Parse AI
                        </button>
                      )}
                      {aiFeaturesConfig.voiceEntry && (
                        <button 
                          type="button" 
                          onClick={toggleListen}
                          className={`text-[10px] px-2 py-0.5 rounded-full transition flex items-center gap-1 ${isListening ? "bg-red-100 text-red-600 animate-pulse" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
                        >
                          {isListening ? <Mic size={10} /> : <MicOff size={10} />} Voice
                        </button>
                      )}
                    </div>
                  </div>
                  <input 
                    type="text" 
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required 
                    className="w-full px-3 py-2 bg-background border border-input rounded-lg focus:ring-2 focus:ring-primary outline-none" 
                    placeholder="e.g. read 20 pages high priority learning"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between items-end mb-1">
                      <label className="block text-sm font-medium">Category</label>
                      {aiFeaturesConfig.autoCategorization && (
                        <button 
                          type="button"
                          onClick={handleSuggestCategory}
                          disabled={isCategorizing || !title.trim()}
                          className="text-[10px] text-primary hover:underline disabled:opacity-50"
                        >
                          {isCategorizing ? "Thinking..." : "Suggest"}
                        </button>
                      )}
                    </div>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {customConfig.categories.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Priority</label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Priority" />
                      </SelectTrigger>
                      <SelectContent>
                        {customConfig.priorities.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Target Date</label>
                  <Select value={dateOption} onValueChange={(val: any) => setDateOption(val)}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select target date" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="today">Today ({format(new Date(), "MMM d")})</SelectItem>
                      <SelectItem value="tomorrow">Tomorrow ({format(new Date(Date.now() + 86400000), "MMM d")})</SelectItem>
                      <SelectItem value="custom">Pick Specific Date...</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {dateOption === "custom" && (
                  <div className="animate-in fade-in slide-in-from-top-1 duration-150 space-y-1">
                    <label className="block text-sm font-medium">Choose Date</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none text-foreground text-sm text-left flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate">{customDate ? format(new Date(customDate + "T00:00:00"), "PPP") : "Select a date..."}</span>
                          <CalendarIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={customDate ? new Date(customDate + "T00:00:00") : undefined}
                          onSelect={(date) => {
                            if (date) {
                              setCustomDate(format(date, "yyyy-MM-dd"));
                            }
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium mb-1">Notes (Optional)</label>
                  <textarea 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2} 
                    className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none" 
                    placeholder="Add some context..."
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button type="submit" className="flex-grow bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-2 px-4 rounded-lg transition">
                    Add Goal
                  </button>
                  <button 
                    type="button" 
                    onClick={handleOpenTemplatePicker}
                    className="bg-secondary hover:bg-secondary/80 text-secondary-foreground p-2 rounded-lg transition flex items-center justify-center h-10 w-10 shrink-0"
                    title="Load from Template"
                  >
                    <Wand size={18} />
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-card p-6 rounded-xl shadow-sm border border-border">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Activity className="text-yellow-500" size={20} /> Daily Vibe
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">How's your Mood?</label>
                  <Select value={metadata.mood || ""} onValueChange={(val) => setDayMetadata(todayStr, { mood: val })}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select mood" />
                    </SelectTrigger>
                    <SelectContent>
                      {customConfig.moods.map(m => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Energy Levels?</label>
                  <Select value={metadata.energy || ""} onValueChange={(val) => setDayMetadata(todayStr, { energy: val })}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select energy" />
                    </SelectTrigger>
                    <SelectContent>
                      {customConfig.energies.map(e => (
                        <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Goals List & AI Briefing */}
          <div className="lg:col-span-2 space-y-8">
            <div className="bg-card p-6 rounded-xl shadow-sm border border-border min-h-[400px]">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold">Today's Goals</h2>
                <span className="bg-secondary text-secondary-foreground text-xs font-bold px-2 py-1 rounded-full">
                  {todaysGoals.length} Goals
                </span>
              </div>
              <div className="space-y-4">
                {todaysGoals.length === 0 ? (
                  <div className="text-center py-20 text-muted-foreground italic">
                    No goals set for today yet. Start by adding one!
                  </div>
                ) : (
                  todaysGoals.map(goal => {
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
                        className="group flex flex-col p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-accent/50 transition duration-200 gap-3 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-4 min-w-0">
                          <div className="flex items-center gap-4 min-w-0 flex-1">
                            <button onClick={() => handleToggleGoal(goal)} className="text-primary hover:scale-110 transition shrink-0 cursor-pointer">
                              {goal.completed ? <CheckCircle size={24} /> : <Circle size={24} />}
                            </button>
                            <div className="min-w-0 flex-1">
                              <h3 className={`font-semibold truncate ${goal.completed ? "line-through opacity-50" : ""}`} title={goal.title}>{goal.title}</h3>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <PriorityBadge priorityId={goal.priority} customConfig={customConfig} />
                                <span className="text-xs text-muted-foreground font-medium">{goal.category}</span>
                                {goal.streakId && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent text-muted-foreground font-bold uppercase tracking-wider flex items-center gap-1" title="Part of a streak">
                                    <Repeat size={10} /> Streak
                                  </span>
                                )}
                                {goal.notes && <StickyNote size={12} className="text-muted-foreground" title={goal.notes} />}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 md:opacity-0 md:group-hover:opacity-100 transition shrink-0">
                            <button onClick={() => setEditingGoal(goal)} className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-muted-foreground hover:bg-accent rounded-lg cursor-pointer" title="Edit Goal">
                              <Edit2 size={16} />
                            </button>
                            <button onClick={() => deleteGoal(goal.id)} className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer" title="Delete Goal">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>

                        {/* Interactive Quantitative Metric Slider */}
                        {hasMetric && (
                          <div className="pt-2 border-t border-border/40 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-1.5">
                                <Gauge size={13} className="text-primary" />
                                <span className="font-extrabold text-foreground">
                                  {current}
                                </span>
                                <span className="text-muted-foreground font-medium">
                                  / {target} {unit}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-primary">
                                  {percentage}%
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = Math.max(start, Math.round((current - step) * 1000) / 1000);
                                  updateGoalProgress(goal.id, next);
                                }}
                                disabled={goal.completed || current <= start}
                                className="p-1 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
                                title={`Decrease by ${step} ${unit}`}
                              >
                                <Minus size={12} />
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
                                className="p-1 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
                                title={`Increase by ${step} ${unit}`}
                              >
                                <Plus size={12} />
                              </button>
                            </div>

                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                              <span>Min: {start} {unit}</span>
                              <span className="font-semibold text-primary/80">Step: ±{step} {unit}</span>
                              <span>Max: {target} {unit}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Daily AI Briefing */}
            {isLoadingBriefing ? (
              <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 animate-pulse flex items-start gap-4">
                <div className="p-2 bg-primary/10 rounded-full text-primary shrink-0 w-10 h-10 flex items-center justify-center">
                  <Bot size={24} className="opacity-50" />
                </div>
                <div className="flex-1 space-y-3 pt-2">
                  <div className="h-4 bg-primary/20 rounded w-1/4" />
                  <div className="space-y-2">
                    <div className="h-3 bg-primary/10 rounded w-full" />
                    <div className="h-3 bg-primary/10 rounded w-5/6" />
                    <div className="h-3 bg-primary/10 rounded w-4/5" />
                  </div>
                </div>
              </div>
            ) : briefing ? (
              <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 flex items-start gap-4 transition-all duration-300 animate-in fade-in slide-in-from-bottom-2">
                <div className="p-2 bg-primary/10 rounded-full text-primary shrink-0"><Bot size={24} /></div>
                <div>
                  <h3 className="font-semibold text-primary mb-1">Your Daily AI Briefing</h3>
                  <p className="text-sm text-foreground/80 leading-relaxed">{briefing}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Template Picker Modal */}
      {showTemplatePicker && (() => {
        if (!selectedTemplateId) {
          return createPortal(
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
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
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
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
