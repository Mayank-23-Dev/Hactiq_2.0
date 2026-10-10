import React, { useState } from "react";
import { Layout } from "../Layout";
import { useApp, Priority, GoalTemplate, GoalTemplateItem } from "../../store";
import { 
  Plus, 
  Trash2, 
  X, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  CheckSquare, 
  Square, 
  Pencil, 
  Sparkles, 
  Share2, 
  Clock, 
  Check, 
  Sliders, 
  Gauge, 
  Minus, 
  Target, 
  Layers, 
  Calendar as CalendarIcon, 
  Filter, 
  CheckCircle2, 
  Copy,
  TrendingUp,
  Flame,
  ArrowRight,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PriorityBadge } from "./Shared";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface ParsedGoalItem {
  title: string;
  category: string;
  priority: Priority;
  notes: string;
  startValue?: number;
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  precision?: number;
}

interface ParsedTemplate {
  name: string;
  description: string;
  items: ParsedGoalItem[];
}

interface ModalItem {
  id?: string;
  title: string;
  category: string;
  priority: Priority;
  notes: string;
  isMetric: boolean;
  startValue: number;
  targetValue: number;
  currentValue: number;
  unit: string;
  precision: number;
}

function parseTemplateTxt(content: string): ParsedTemplate {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  
  const isStandardFormat = lines.some(line => {
    const lower = line.toLowerCase();
    return lower.startsWith("template:") || lower.startsWith("goal:");
  });

  if (isStandardFormat) {
    let name = "";
    let description = "";
    let items: ParsedGoalItem[] = [];
    let currentItem: ParsedGoalItem | null = null;
    
    for (let line of lines) {
      if (line.toLowerCase().startsWith("template:") || line.toLowerCase().startsWith("name:")) {
        name = line.substring(line.indexOf(":") + 1).trim();
        continue;
      }
      if (line.toLowerCase().startsWith("description:")) {
        if (currentItem) {
          currentItem.notes = line.substring(line.indexOf(":") + 1).trim();
        } else {
          description = line.substring(line.indexOf(":") + 1).trim();
        }
        continue;
      }
      if (line.toLowerCase().startsWith("goal:")) {
        const goalTitle = line.substring(line.indexOf(":") + 1).trim();
        currentItem = {
          title: goalTitle,
          category: "Work",
          priority: "medium",
          notes: ""
        };
        items.push(currentItem);
        continue;
      }
      if (currentItem) {
        const lower = line.toLowerCase();
        if (lower.startsWith("category:")) {
          const val = line.substring(line.indexOf(":") + 1).trim();
          if (["Health", "Work", "Personal", "Learning", "Other"].includes(val)) {
            currentItem.category = val;
          }
        } else if (lower.startsWith("priority:")) {
          const val = line.substring(line.indexOf(":") + 1).trim().toLowerCase();
          if (val.includes("high")) {
            currentItem.priority = "high";
          } else if (val.includes("low")) {
            currentItem.priority = "low";
          } else {
            currentItem.priority = "medium";
          }
        } else if (lower.startsWith("notes:") || lower.startsWith("note:")) {
          currentItem.notes = line.substring(line.indexOf(":") + 1).trim();
        } else if (lower.startsWith("start:") || lower.startsWith("startvalue:")) {
          const val = parseFloat(line.substring(line.indexOf(":") + 1).trim());
          if (!isNaN(val)) currentItem.startValue = val;
        } else if (lower.startsWith("target:") || lower.startsWith("targetvalue:") || lower.startsWith("end:")) {
          const val = parseFloat(line.substring(line.indexOf(":") + 1).trim());
          if (!isNaN(val)) currentItem.targetValue = val;
        } else if (lower.startsWith("unit:")) {
          currentItem.unit = line.substring(line.indexOf(":") + 1).trim();
        } else if (lower.startsWith("precision:") || lower.startsWith("step:")) {
          const val = parseFloat(line.substring(line.indexOf(":") + 1).trim());
          if (!isNaN(val)) currentItem.precision = val;
        }
      }
    }
    
    return {
      name: name || "Imported Template",
      description: description || "Imported from .txt file",
      items: items.length > 0 ? items : [{ title: "First Action", category: "Work", priority: "medium", notes: "" }]
    };
  } else {
    // Freeform Goal List Parser
    let name = "";
    let description = "";
    let items: ParsedGoalItem[] = [];
    
    if (lines[0]) {
      name = lines[0].replace(/^[#\s\-*]+/g, "").trim();
    }
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const lower = line.toLowerCase();
      
      const isHeader = 
        lower.startsWith("phase") || 
        lower.startsWith("module") || 
        lower.startsWith("part ") || 
        lower.startsWith("section") || 
        lower.startsWith("week") || 
        lower.startsWith("day") ||
        (line.toUpperCase() === line && line.length > 3 && !/^\d+\./.test(line));
        
      if (isHeader) {
        if (!description) {
          description = `Imported routine: contains section ${line}`;
        }
        continue;
      }
      
      const numberMatch = line.match(/^(\d+[\.\-\)]|\-|\*)\s*(.*)$/);
      if (numberMatch) {
        const goalTitle = numberMatch[2].trim();
        if (goalTitle) {
          items.push({
            title: goalTitle,
            category: "Work",
            priority: "medium",
            notes: ""
          });
        }
      } else {
        if (items.length > 0) {
          const prevItem = items[items.length - 1];
          if (prevItem.notes) {
            prevItem.notes += "\n" + line;
          } else {
            prevItem.notes = line;
          }
        } else if (!description) {
          description = line;
        }
      }
    }
    
    return {
      name: name || "Routine List",
      description: description || "Imported Syllabus/Checklist",
      items: items.length > 0 ? items : [{ title: "First Action", category: "Work", priority: "medium", notes: "" }]
    };
  }
}

export function TemplatesView() {
  const { 
    templates, 
    addTemplate, 
    updateTemplate, 
    deleteTemplate, 
    customConfig, 
    getTemplateShareLink,
    updateTemplateItemProgress
  } = useApp();
  
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDesc, setConfirmDesc] = useState("");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  
  // Modal form states
  const [templateName, setTemplateName] = useState("");
  const [templateDesc, setTemplateDesc] = useState("");
  const [templateDueDate, setTemplateDueDate] = useState("");
  const [modalItems, setModalItems] = useState<ModalItem[]>([
    { 
      title: "", 
      category: "Work", 
      priority: "medium", 
      notes: "",
      isMetric: false,
      startValue: 0,
      targetValue: 10,
      currentValue: 0,
      unit: "tasks",
      precision: 1
    }
  ]);

  const [creationMode, setCreationMode] = useState<"manual" | "import">("manual");
  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [importedData, setImportedData] = useState<ParsedTemplate | null>(null);

  // Page filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>("all");

  // Card expansion and share copied states
  const [expandedTemplates, setExpandedTemplates] = useState<Record<string, boolean>>({});
  const [copiedTemplateId, setCopiedTemplateId] = useState<string | null>(null);

  // Goal progress calculation
  const calculateGoalProgress = (items: GoalTemplateItem[] = []) => {
    if (!items.length) return { percentage: 0, achievedCount: 0, totalCount: 0 };
    let totalScore = 0;
    let achievedCount = 0;
    items.forEach(item => {
      const hasMetric = item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
      if (hasMetric) {
        const start = item.startValue ?? 0;
        const target = item.targetValue ?? 10;
        const current = item.currentValue ?? start;
        const fraction = Math.min(1, Math.max(0, (current - start) / (target - start)));
        totalScore += fraction;
        if (current >= target) achievedCount++;
      } else {
        const done = (item.currentValue ?? 0) >= 1;
        totalScore += done ? 1 : 0;
        if (done) achievedCount++;
      }
    });
    const percentage = Math.min(100, Math.round((totalScore / items.length) * 100));
    return { percentage, achievedCount, totalCount: items.length };
  };

  // Summary statistics
  const totalGoalsCount = templates.length;
  const totalTargetsCount = templates.reduce((acc, t) => acc + (t.items?.length || 0), 0);
  const metricSlidersCount = templates.reduce((acc, t) => {
    return acc + (t.items?.filter(item => item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0)).length || 0);
  }, 0);
  const completedGoalsCount = templates.filter(t => {
    const { percentage } = calculateGoalProgress(t.items);
    return (t.items?.length || 0) > 0 && percentage === 100;
  }).length;
  const activeGoalsCount = templates.filter(t => {
    const isExpired = t.dueDate ? new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now() : false;
    const { percentage } = calculateGoalProgress(t.items);
    return !isExpired && percentage < 100;
  }).length;

  const handleOpenAddModal = () => {
    setEditingId(null);
    setTemplateName("");
    setTemplateDesc("");
    setTemplateDueDate("");
    setModalItems([{ 
      title: "", 
      category: "Work", 
      priority: "medium", 
      notes: "",
      isMetric: false,
      startValue: 0,
      targetValue: 10,
      currentValue: 0,
      unit: "units",
      precision: 1
    }]);
    setCreationMode("manual");
    setImportedData(null);
    setShowFormatGuide(false);
    setShowModal(true);
  };

  const handleOpenEditModal = (template: GoalTemplate) => {
    setEditingId(template.id);
    setTemplateName(template.name);
    setTemplateDesc(template.description || "");
    setTemplateDueDate(template.dueDate || "");
    setModalItems((template.items || []).map(item => {
      const hasMetric = item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
      return {
        id: item.id,
        title: item.title,
        category: item.category as any,
        priority: item.priority as Priority,
        notes: item.notes || "",
        isMetric: hasMetric,
        startValue: item.startValue ?? 0,
        targetValue: item.targetValue ?? 10,
        currentValue: item.currentValue ?? item.startValue ?? 0,
        unit: item.unit || (hasMetric ? "units" : ""),
        precision: item.precision ?? 1
      };
    }));
    setCreationMode("manual");
    setImportedData(null);
    setShowFormatGuide(false);
    setShowModal(true);
  };

  const handleShareTemplate = (template: GoalTemplate) => {
    const link = getTemplateShareLink(template.id);
    navigator.clipboard.writeText(link);
    setCopiedTemplateId(template.id);
    toast.success(`1-Click share link for "${template.name}" copied to clipboard!`);
    setTimeout(() => setCopiedTemplateId(null), 2500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      try {
        const parsed = parseTemplateTxt(text);
        setTemplateName(parsed.name);
        setTemplateDesc(parsed.description);
        setModalItems(parsed.items.map(item => ({
          title: item.title,
          category: item.category,
          priority: item.priority,
          notes: item.notes || "",
          isMetric: item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0),
          startValue: item.startValue ?? 0,
          targetValue: item.targetValue ?? 10,
          currentValue: item.currentValue ?? item.startValue ?? 0,
          unit: item.unit || "units",
          precision: item.precision ?? 1
        })));
        setImportedData(parsed);
        toast.success(`Loaded "${parsed.name}" with ${parsed.items.length} items!`);
      } catch (err) {
        toast.error("Failed to parse .txt file. Check format.");
      }
    };
    reader.readAsText(file);
  };

  const addGoalRow = () => {
    setModalItems(prev => [
      ...prev, 
      { 
        title: "", 
        category: "Work", 
        priority: "medium", 
        notes: "",
        isMetric: false,
        startValue: 0,
        targetValue: 10,
        currentValue: 0,
        unit: "units",
        precision: 1
      }
    ]);
  };

  const removeGoalRow = (index: number) => {
    setModalItems(prev => prev.filter((_, i) => i !== index));
  };

  const updateGoalRow = (index: number, field: keyof ModalItem, value: any) => {
    setModalItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) {
      toast.error("Goal name is required");
      return;
    }

    const validItems = modalItems.filter(item => item.title.trim());
    if (validItems.length === 0) {
      toast.error("At least one goal with a title is required");
      return;
    }

    const payloadItems = validItems.map(item => {
      if (item.isMetric) {
        const start = Number(item.startValue) || 0;
        const target = Number(item.targetValue) || 10;
        const prec = Number(item.precision) || 1;
        const cur = item.currentValue !== undefined ? Number(item.currentValue) : start;
        return {
          title: item.title,
          category: item.category,
          priority: item.priority,
          notes: item.notes,
          startValue: start,
          targetValue: target,
          currentValue: cur,
          unit: item.unit.trim() || "units",
          precision: prec
        };
      }
      return {
        title: item.title,
        category: item.category,
        priority: item.priority,
        notes: item.notes
      };
    });

    if (editingId) {
      updateTemplate(editingId, templateName, templateDesc, payloadItems, templateDueDate);
      toast.success("Goal updated!");
    } else {
      addTemplate(templateName, templateDesc, payloadItems, templateDueDate);
      toast.success("Goal created!");
    }

    setShowModal(false);
  };

  const toggleTemplateExpand = (id: string) => {
    setExpandedTemplates(prev => ({ ...prev, [id]: prev[id] === undefined ? false : !prev[id] }));
  };

  const isTemplateExpanded = (id: string) => {
    return expandedTemplates[id] !== false;
  };

  // Filter goals
  const filteredTemplates = templates.filter(t => {
    const query = searchQuery.toLowerCase();
    const nameMatch = t.name.toLowerCase().includes(query);
    const descMatch = (t.description || "").toLowerCase().includes(query);
    const itemMatch = (t.items || []).some(item => 
      item.title.toLowerCase().includes(query) || 
      item.notes.toLowerCase().includes(query)
    );
    const matchesSearch = nameMatch || descMatch || itemMatch;
    if (!matchesSearch) return false;

    const isExpired = t.dueDate ? new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now() : false;
    const { percentage } = calculateGoalProgress(t.items);
    const isCompleted = (t.items?.length || 0) > 0 && percentage === 100;
    
    if (selectedFilter === "all") return true;
    if (selectedFilter === "sliders") {
      return (t.items || []).some(item => item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0));
    }
    if (selectedFilter === "active") {
      return !isExpired && !isCompleted;
    }
    if (selectedFilter === "completed") {
      return isCompleted;
    }
    return (t.items || []).some(item => item.category?.toLowerCase() === selectedFilter.toLowerCase());
  });

  return (
    <Layout title="Goals">
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
        
        {/* Top Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-card via-card to-accent/30 border border-border p-6 sm:p-8 shadow-sm">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-12 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider">
                <Target size={13} className="text-primary" />
                Active Goals & Precision Targets
              </div>
              <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
                Goals
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Define your goals, configure quantitative targets and precision sliders, and update your progress live as you move towards completion.
              </p>
            </div>

            <button 
              onClick={handleOpenAddModal}
              className="inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-3 px-6 rounded-2xl transition shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus size={20} />
              <span>Create Goal</span>
            </button>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-border/60">
            <div className="p-3.5 rounded-2xl bg-background/60 border border-border/60 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold">
                <Target size={14} className="text-primary" />
                <span>Total Goals</span>
              </div>
              <p className="text-2xl font-black text-foreground mt-1">{totalGoalsCount}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-background/60 border border-border/60 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold">
                <Sliders size={14} className="text-primary" />
                <span>Metric Sliders</span>
              </div>
              <p className="text-2xl font-black text-foreground mt-1">{metricSlidersCount}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-background/60 border border-border/60 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold">
                <Layers size={14} className="text-primary" />
                <span>Total Targets</span>
              </div>
              <p className="text-2xl font-black text-foreground mt-1">{totalTargetsCount}</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-background/60 border border-border/60 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold">
                <CheckCircle2 size={14} className="text-emerald-500" />
                <span>Goals Completed</span>
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{completedGoalsCount}</p>
            </div>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search goals, targets, or milestones..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-card border border-border rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-foreground"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")} 
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: "all", label: "All Goals" },
              { id: "sliders", label: "Sliders Only" },
              { id: "active", label: "Active" },
              { id: "completed", label: "Completed" },
              { id: "work", label: "Work" },
              { id: "health", label: "Health" },
              { id: "learning", label: "Learning" },
              { id: "personal", label: "Personal" }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setSelectedFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedFilter === f.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Goals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.length === 0 ? (
            <div className="col-span-full text-center py-20 px-4 bg-card rounded-3xl border border-dashed border-border space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-muted/50 text-muted-foreground flex items-center justify-center mx-auto">
                <Target size={28} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-foreground">No Goals Found</h3>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  {searchQuery || selectedFilter !== "all" 
                    ? "No goals match your search or filter. Try clearing filters."
                    : "You haven't created any goals yet. Start by defining your targets and precision metrics."}
                </p>
              </div>
              <button
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition cursor-pointer"
              >
                <Plus size={14} /> Create Goal
              </button>
            </div>
          ) : (
            filteredTemplates.map(t => {
              const expanded = isTemplateExpanded(t.id);
              const items = t.items || [];
              const goalCount = items.length;
              const metricCount = items.filter(item => item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0)).length;
              const isExpired = t.dueDate ? new Date(`${t.dueDate}T23:59:59`).getTime() < Date.now() : false;
              const isCopied = copiedTemplateId === t.id;

              const { percentage, achievedCount } = calculateGoalProgress(items);
              const isCompleteGoal = goalCount > 0 && percentage === 100;

              return (
                <div 
                  key={t.id} 
                  className={`group rounded-3xl bg-card border transition-all duration-200 flex flex-col justify-between overflow-hidden ${
                    isCompleteGoal 
                      ? "border-emerald-500/40 shadow-sm shadow-emerald-500/5 hover:border-emerald-500" 
                      : "border-border hover:border-primary/40 hover:shadow-md"
                  }`}
                >
                  {/* Card Top */}
                  <div className="p-5 sm:p-6 space-y-4">
                    {/* Header: Title, Status Badge, Due Date, Actions */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-extrabold text-lg text-foreground tracking-tight truncate" title={t.name}>
                            {t.name}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          {isCompleteGoal ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                              <CheckCircle2 size={11} /> Completed (100%)
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-destructive bg-destructive/10 px-2 py-0.5 rounded-md border border-destructive/20">
                              <AlertCircle size={11} /> Expired ({t.dueDate})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                              <Target size={11} /> In Progress ({percentage}%)
                            </span>
                          )}

                          {t.dueDate && !isExpired && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-md border border-border/40">
                              <Clock size={11} /> Due {t.dueDate}
                            </span>
                          )}

                          {metricCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                              <Sliders size={11} /> {metricCount} slider{metricCount === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 shrink-0">
                        {/* 1-Click Share Button */}
                        <button 
                          onClick={() => handleShareTemplate(t)}
                          className={`p-2 rounded-xl transition-all cursor-pointer ${
                            isCopied 
                              ? "bg-emerald-500/20 text-emerald-500 border border-emerald-500/30" 
                              : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                          }`}
                          title="Copy 1-Click Shareable Link"
                        >
                          {isCopied ? <Check size={16} /> : <Share2 size={16} />}
                        </button>

                        {/* Edit Button */}
                        <button 
                          onClick={() => handleOpenEditModal(t)}
                          className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition cursor-pointer"
                          title="Edit Goal"
                        >
                          <Pencil size={16} />
                        </button>

                        {/* Delete Button */}
                        <button 
                          onClick={() => {
                            setConfirmTitle("Delete Goal");
                            setConfirmDesc(`Are you sure you want to permanently delete "${t.name}"? This cannot be undone.`);
                            setConfirmAction(() => () => {
                              deleteTemplate(t.id);
                              toast.success("Goal deleted");
                            });
                            setConfirmOpen(true);
                          }}
                          className="p-2 text-destructive hover:bg-destructive/10 rounded-xl transition cursor-pointer"
                          title="Delete Goal"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Overall Goal Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-muted-foreground text-[11px]">
                          {achievedCount} of {goalCount} {goalCount === 1 ? "target" : "targets"} reached
                        </span>
                        <span className={`font-black ${isCompleteGoal ? "text-emerald-600 dark:text-emerald-400" : "text-primary"}`}>
                          {percentage}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-muted/60 overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-300 rounded-full ${
                            isCompleteGoal ? "bg-emerald-500" : "bg-primary"
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Description */}
                    {t.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {t.description}
                      </p>
                    )}

                    {/* Expand/Collapse Toggle Button */}
                    <div className="flex items-center justify-between pt-1 border-t border-border/50">
                      <button
                        onClick={() => toggleTemplateExpand(t.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition cursor-pointer"
                      >
                        <span>{expanded ? "Hide Targets" : `View Targets (${goalCount})`}</span>
                        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>

                    {/* Targets List with Sliders & Checkpoints */}
                    {expanded && (
                      <div className="space-y-3 pt-1">
                        {items.map(item => {
                          const hasMetric = item.targetValue !== undefined && item.targetValue > (item.startValue ?? 0);
                          const start = item.startValue ?? 0;
                          const target = item.targetValue ?? 10;
                          const current = item.currentValue ?? start;
                          const step = item.precision ?? 1;
                          const unit = item.unit || "";
                          const percentage = Math.min(100, Math.max(0, Math.round(((current - start) / (target - start)) * 100)));
                          const isComplete = hasMetric ? current >= target : (item.currentValue ?? 0) >= 1;

                          return (
                            <div 
                              key={item.id} 
                              className={`p-3 rounded-2xl border transition-all ${
                                isComplete 
                                  ? "bg-emerald-500/[0.04] border-emerald-500/20" 
                                  : "bg-background/80 border-border shadow-sm"
                              }`}
                            >
                              {/* Title & Checkbox / Milestone Row */}
                              <div className="flex items-start gap-2.5">
                                {!hasMetric ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateTemplateItemProgress(t.id, item.id, isComplete ? 0 : 1);
                                    }}
                                    className="mt-0.5 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                                    title={isComplete ? "Mark as in-progress" : "Mark as completed"}
                                  >
                                    {isComplete ? (
                                      <CheckSquare size={16} className="text-emerald-500 fill-emerald-500/10" />
                                    ) : (
                                      <Square size={16} />
                                    )}
                                  </button>
                                ) : (
                                  <div className="mt-0.5 text-primary shrink-0">
                                    <Target size={16} />
                                  </div>
                                )}
                                
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className={`text-xs font-bold truncate ${isComplete && !hasMetric ? "line-through text-muted-foreground" : "text-foreground"}`}>
                                      {item.title}
                                    </p>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <PriorityBadge priorityId={item.priority as any} customConfig={customConfig} />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-semibold uppercase tracking-wider">
                                      {item.category}
                                    </span>
                                    {item.notes && (
                                      <span className="text-[10px] text-muted-foreground italic truncate">
                                        {item.notes}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Interactive Metric Slider (if quantitative) */}
                              {hasMetric && (
                                <div className="mt-3 pt-2.5 border-t border-border/50 space-y-2">
                                  {/* Progress readout & badge */}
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
                                    
                                    <div className="flex items-center gap-1.5">
                                      {isComplete ? (
                                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-0.5">
                                          <CheckCircle2 size={10} /> 100%
                                        </span>
                                      ) : (
                                        <span className="text-[10px] font-bold text-muted-foreground">
                                          {percentage}%
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Slider with step nudge buttons */}
                                  <div className="flex items-center gap-2">
                                    {/* Decrement Step Button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextVal = Math.max(start, Math.round((current - step) * 1000) / 1000);
                                        updateTemplateItemProgress(t.id, item.id, nextVal);
                                      }}
                                      disabled={current <= start}
                                      className="p-1 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
                                      title={`Decrease by ${step} ${unit}`}
                                    >
                                      <Minus size={12} />
                                    </button>

                                    {/* Shadcn Slider Component */}
                                    <Slider
                                      value={[current]}
                                      min={start}
                                      max={target}
                                      step={step}
                                      onValueChange={(vals) => {
                                        updateTemplateItemProgress(t.id, item.id, vals[0]);
                                      }}
                                      className="flex-1"
                                    />

                                    {/* Increment Step Button */}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextVal = Math.min(target, Math.round((current + step) * 1000) / 1000);
                                        updateTemplateItemProgress(t.id, item.id, nextVal);
                                      }}
                                      disabled={current >= target}
                                      className="p-1 rounded-lg bg-muted hover:bg-muted/80 text-muted-foreground disabled:opacity-30 cursor-pointer transition shrink-0"
                                      title={`Increase by ${step} ${unit}`}
                                    >
                                      <Plus size={12} />
                                    </button>
                                  </div>

                                  {/* Step Precision Pill */}
                                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                    <span>Min: {start} {unit}</span>
                                    <span className="font-semibold text-primary/80">Step: ±{step} {unit}</span>
                                    <span>Max: {target} {unit}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Card Bottom CTA */}
                  {isCompleteGoal ? (
                    <div className="p-3.5 bg-emerald-500/10 border-t border-emerald-500/20 text-center flex items-center justify-center gap-2 text-xs font-black text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={15} />
                      Goal Completed! All targets achieved.
                    </div>
                  ) : (
                    <div className="p-3 bg-muted/20 border-t border-border/60 flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEditModal(t)}
                        className="flex-1 py-2 px-3 rounded-xl bg-muted/60 hover:bg-muted text-foreground text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Pencil size={13} />
                        Edit Targets
                      </button>
                      <button
                        onClick={() => handleShareTemplate(t)}
                        className="py-2 px-3 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                        title="Share Goal"
                      >
                        <Share2 size={13} />
                        Share
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* CREATE / EDIT TEMPLATE MODAL */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent 
          className="w-[95%] sm:max-w-[850px] lg:max-w-4xl p-6 sm:p-8 rounded-3xl bg-background border border-border shadow-2xl overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-h-[90vh]"
        >
          <DialogHeader className="space-y-2 pb-2 text-left">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                <Target size={22} className="text-primary" />
              </div>
              <div>
                <DialogTitle className="text-xl font-extrabold text-foreground">
                  {editingId ? "Edit Goal" : "Create New Goal"}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Set up your goal with measurable targets, completion deadline, and precision sliders.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Creation Mode Switcher */}
          <div className="flex p-1 bg-muted/40 border border-border/50 rounded-2xl gap-1 my-2">
            <button
              type="button"
              onClick={() => setCreationMode("manual")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                creationMode === "manual"
                  ? "bg-background text-foreground shadow-sm font-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Interactive Goal Builder
            </button>
            <button
              type="button"
              onClick={() => setCreationMode("import")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                creationMode === "import"
                  ? "bg-background text-foreground shadow-sm font-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Import from File (.txt)
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 mt-2">
            {/* Goal Core Info */}
            <div className="space-y-3.5 bg-muted/20 p-4 rounded-2xl border border-border/60">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1.5">
                  Goal Title *
                </label>
                <input 
                  type="text" 
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  required 
                  className="w-full px-3.5 py-2.5 bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl outline-none text-foreground text-sm font-semibold transition" 
                  placeholder="e.g., Run Half Marathon, Read 24 Books, Q3 Revenue Sprint"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground mb-1.5">
                    Description & Strategy (Optional)
                  </label>
                  <input 
                    type="text" 
                    value={templateDesc}
                    onChange={(e) => setTemplateDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-background border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl outline-none text-foreground text-xs font-medium transition" 
                    placeholder="Short description or strategy for this goal..."
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-[11px] font-black uppercase tracking-wider text-muted-foreground">
                      Target Completion Date (Optional)
                    </label>
                    {templateDueDate && (
                      <button 
                        type="button" 
                        onClick={() => setTemplateDueDate("")} 
                        className="text-[10px] text-muted-foreground hover:text-destructive underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-10 rounded-xl border-border bg-background hover:bg-muted/40 text-xs cursor-pointer",
                          !templateDueDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
                        {templateDueDate ? (
                          format(new Date(`${templateDueDate}T00:00:00`), "PPP")
                        ) : (
                          <span>Pick a target completion date...</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-2xl bg-card border border-border shadow-2xl z-50" align="start">
                      <Calendar
                        mode="single"
                        selected={templateDueDate ? new Date(`${templateDueDate}T00:00:00`) : undefined}
                        onSelect={(date) => {
                          setTemplateDueDate(date ? format(date, "yyyy-MM-dd") : "");
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            {creationMode === "manual" ? (
              /* Goal Items Builder */
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                    Targets & Milestones in this Goal ({modalItems.length})
                  </span>
                  <button 
                    type="button"
                    onClick={addGoalRow}
                    className="text-xs text-primary bg-primary/10 border border-primary/20 font-bold px-3 py-1.5 rounded-xl transition hover:bg-primary/20 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} /> Add Another Target
                  </button>
                </div>

                <div className="space-y-4">
                  {modalItems.map((item, index) => (
                    <div 
                      key={index} 
                      className="p-4 bg-card border border-border rounded-2xl space-y-3 relative group shadow-sm"
                    >
                      {/* Top bar of goal item */}
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-extrabold text-foreground flex items-center gap-1.5">
                          <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] flex items-center justify-center font-bold">
                            {index + 1}
                          </span>
                          Target #{index + 1}
                        </span>

                        <div className="flex items-center gap-2">
                          {/* Toggle Quantitative Slider */}
                          <button 
                            type="button"
                            onClick={() => updateGoalRow(index, "isMetric", !item.isMetric)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer ${
                              item.isMetric 
                                ? "bg-primary text-primary-foreground shadow-sm" 
                                : "bg-muted text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Sliders size={12} />
                            {item.isMetric ? "Quantitative Slider" : "Simple Checklist"}
                          </button>

                          {modalItems.length > 1 && (
                            <button 
                              type="button"
                              onClick={() => removeGoalRow(index)}
                              className="text-destructive hover:bg-destructive/10 p-1.5 rounded-lg transition cursor-pointer"
                              title="Delete this goal"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Main Goal Details */}
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                            Goal Title *
                          </label>
                          <input 
                            type="text" 
                            value={item.title}
                            onChange={(e) => updateGoalRow(index, "title", e.target.value)}
                            required 
                            placeholder="e.g., Morning Run, Read Pages, Deep Work"
                            className="w-full px-3 py-2 text-xs bg-muted/30 border border-input focus:border-primary rounded-xl outline-none text-foreground font-semibold transition" 
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                              Category
                            </label>
                            <Select 
                              value={item.category} 
                              onValueChange={(val: any) => updateGoalRow(index, "category", val)}
                            >
                              <SelectTrigger className="w-full bg-muted/30 text-foreground h-9 text-xs rounded-xl">
                                <SelectValue placeholder="Category" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Health">Health</SelectItem>
                                <SelectItem value="Work">Work</SelectItem>
                                <SelectItem value="Personal">Personal</SelectItem>
                                <SelectItem value="Learning">Learning</SelectItem>
                                <SelectItem value="Other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                              Priority
                            </label>
                            <Select 
                              value={item.priority} 
                              onValueChange={(val: any) => updateGoalRow(index, "priority", val)}
                            >
                              <SelectTrigger className="w-full bg-muted/30 text-foreground h-9 text-xs rounded-xl">
                                <SelectValue placeholder="Priority" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="low">Low</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="high">High</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                            Notes (Optional)
                          </label>
                          <input 
                            type="text" 
                            value={item.notes}
                            onChange={(e) => updateGoalRow(index, "notes", e.target.value)}
                            placeholder="e.g., Target pace: 5min/km, or chapter notes"
                            className="w-full px-3 py-2 text-xs bg-muted/30 border border-input focus:border-primary rounded-xl outline-none text-foreground transition" 
                          />
                        </div>

                        {/* QUANTITATIVE METRIC CONFIGURATION */}
                        {item.isMetric && (
                          <div className="p-3.5 rounded-2xl bg-primary/5 border border-primary/20 space-y-3 animate-in fade-in-50 duration-200">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                              <Gauge size={14} />
                              <span>Quantitative Metric Settings</span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold text-muted-foreground mb-1">
                                  Start Quantity
                                </label>
                                <input 
                                  type="number" 
                                  value={item.startValue}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value) || 0;
                                    updateGoalRow(index, "startValue", v);
                                    if (item.currentValue < v) updateGoalRow(index, "currentValue", v);
                                  }}
                                  className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg text-foreground font-semibold" 
                                  placeholder="0"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-muted-foreground mb-1">
                                  Target Quantity
                                </label>
                                <input 
                                  type="number" 
                                  value={item.targetValue}
                                  onChange={(e) => updateGoalRow(index, "targetValue", parseFloat(e.target.value) || 1)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg text-foreground font-semibold" 
                                  placeholder="100"
                                  required 
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-muted-foreground mb-1">
                                  Precision Step
                                </label>
                                <input 
                                  type="number" 
                                  step="any"
                                  value={item.precision}
                                  onChange={(e) => updateGoalRow(index, "precision", parseFloat(e.target.value) || 1)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg text-foreground font-semibold" 
                                  placeholder="1 or 0.5"
                                  required 
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-bold text-muted-foreground mb-1">
                                  Unit Label
                                </label>
                                <input 
                                  type="text" 
                                  value={item.unit}
                                  onChange={(e) => updateGoalRow(index, "unit", e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg text-foreground font-semibold" 
                                  placeholder="km, pages, hrs"
                                  required 
                                />
                              </div>
                            </div>

                            {/* Live Interactive Slider Preview */}
                            <div className="pt-2 border-t border-primary/10 space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-muted-foreground">Live Slider Preview:</span>
                                <span className="font-bold text-primary">
                                  {item.currentValue} / {item.targetValue} {item.unit}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button 
                                  type="button"
                                  onClick={() => {
                                    const next = Math.max(item.startValue, Math.round((item.currentValue - item.precision) * 1000) / 1000);
                                    updateGoalRow(index, "currentValue", next);
                                  }}
                                  className="p-1 rounded bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <Minus size={12} />
                                </button>
                                <Slider
                                  value={[item.currentValue]}
                                  min={item.startValue}
                                  max={item.targetValue}
                                  step={item.precision}
                                  onValueChange={(vals) => updateGoalRow(index, "currentValue", vals[0])}
                                  className="flex-1"
                                />
                                <button 
                                  type="button"
                                  onClick={() => {
                                    const next = Math.min(item.targetValue, Math.round((item.currentValue + item.precision) * 1000) / 1000);
                                    updateGoalRow(index, "currentValue", next);
                                  }}
                                  className="p-1 rounded bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <Plus size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* IMPORT TAB */
              <div className="space-y-4">
                <div className="space-y-2 bg-muted/20 border border-border/40 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Sparkles size={13} className="text-primary" />
                      Chatbot Prompt Generator
                    </span>
                    <button 
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`Convert my routine checklist or goal list into a formatted Hactiq goal template configuration file.
Ensure that every goal has a title, category (Work, Health, Personal, Learning, or Other), and priority (low, medium, or high).
For quantifiable goals, also include Start, Target, Unit, and Precision.

Use the following exact formatting:

Template: Template Name
Description: Template Description

Goal: Morning Run
Category: Health
Priority: high
Start: 0
Target: 5
Unit: km
Precision: 0.5
Notes: In kilometers

Goal: Read Book
Category: Learning
Priority: medium
Start: 0
Target: 30
Unit: pages
Precision: 1

Goal: Deep Focus
Category: Work
Priority: high
Notes: Non-distracted time

Here is my checklist/routine:
[PASTE YOUR CHECKLIST OR ROUTINE HERE]`);
                        toast.success("Prompt copied to clipboard!");
                      }}
                      className="text-xs font-bold text-primary hover:underline cursor-pointer flex items-center gap-1 bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/20"
                    >
                      <Copy size={12} /> Copy Prompt
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Paste this prompt into ChatGPT, Claude, or Gemini along with your routine. Save the output as a <strong>.txt</strong> file and upload below.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Upload .txt Configuration File
                    </label>
                    <button 
                      type="button"
                      onClick={() => setShowFormatGuide(!showFormatGuide)}
                      className="text-xs text-primary font-bold hover:underline cursor-pointer"
                    >
                      {showFormatGuide ? "Hide Format" : "Show Format"}
                    </button>
                  </div>

                  <input 
                    type="file" 
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="w-full text-xs text-muted-foreground file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-primary file:text-primary-foreground cursor-pointer bg-background border border-input rounded-xl h-11 p-1" 
                  />

                  {showFormatGuide && (
                    <div className="mt-3 bg-muted/30 border border-border/40 p-3.5 rounded-2xl space-y-2 text-xs text-muted-foreground leading-relaxed font-mono">
                      <pre className="text-[10px] bg-black/20 p-2.5 rounded-xl overflow-x-auto text-foreground">
{`Template: Morning Health Sprint
Description: Health and fitness routine

Goal: Morning Jog
Category: Health
Priority: high
Start: 0
Target: 5
Unit: km
Precision: 0.5

Goal: Read Technical Articles
Category: Learning
Priority: medium
Start: 0
Target: 20
Unit: pages
Precision: 1`}
                      </pre>
                    </div>
                  )}
                </div>

                {importedData && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-emerald-600 dark:text-emerald-400 font-extrabold">
                      <span>Loaded Configuration</span>
                      <button 
                        type="button"
                        onClick={() => {
                          setImportedData(null);
                          setTemplateName("");
                          setTemplateDesc("");
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <p className="text-foreground"><strong>Name:</strong> {templateName}</p>
                    <p className="text-foreground"><strong>Goals Count:</strong> {modalItems.length} items</p>
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0 pt-4 border-t border-border/40 flex-col-reverse sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowModal(false)}
                className="flex-1 rounded-xl h-11 font-bold cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-black rounded-xl h-11 transition cursor-pointer text-sm"
              >
                {editingId ? "Save Changes" : "Create Goal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CONFIRMATION DIALOG */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-[420px] bg-card border-border p-6 rounded-3xl flex flex-col gap-4 shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-foreground">
              {confirmTitle}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {confirmDesc}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2.5 mt-2">
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              className="flex-1 rounded-xl h-10 font-bold"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmAction) confirmAction();
                setConfirmOpen(false);
              }}
              className="flex-1 rounded-xl h-10 font-black bg-destructive hover:bg-destructive/95 text-white"
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
