import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Layout } from "../Layout";
import { useApp, Priority, GoalTemplate } from "../../store";
import { Plus, Trash2, X, Search, ChevronDown, ChevronUp, CheckSquare, Square, Pencil, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PriorityBadge } from "./Shared";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ParsedGoalItem {
  title: string;
  category: string;
  priority: Priority;
  notes: string;
}

interface ParsedTemplate {
  name: string;
  description: string;
  items: ParsedGoalItem[];
}

function parseTemplateTxt(content: string): ParsedTemplate {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  
  // Check if it's the standard Hactiq format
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
        if (line.toLowerCase().startsWith("category:")) {
          const val = line.substring(line.indexOf(":") + 1).trim();
          if (["Health", "Work", "Personal", "Learning", "Other"].includes(val)) {
            currentItem.category = val;
          }
        } else if (line.toLowerCase().startsWith("priority:")) {
          const val = line.substring(line.indexOf(":") + 1).trim().toLowerCase();
          if (val.includes("high")) {
            currentItem.priority = "high";
          } else if (val.includes("low")) {
            currentItem.priority = "low";
          } else {
            currentItem.priority = "medium";
          }
        } else if (line.toLowerCase().startsWith("notes:") || line.toLowerCase().startsWith("note:")) {
          currentItem.notes = line.substring(line.indexOf(":") + 1).trim();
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
  const { templates, addTemplate, updateTemplate, deleteTemplate, addGoal, customConfig } = useApp();
  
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
  const [modalItems, setModalItems] = useState<{ id?: string; title: string; category: string; priority: Priority; notes: string }[]>([
    { title: "", category: "Work", priority: "medium", notes: "" }
  ]);

  const [creationMode, setCreationMode] = useState<"manual" | "import">("manual");
  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [importedData, setImportedData] = useState<ParsedTemplate | null>(null);

  // Page filter states
  const [searchQuery, setSearchQuery] = useState("");
  
  // Card expansion and item selection states
  const [expandedTemplates, setExpandedTemplates] = useState<Record<string, boolean>>({});
  const [selectedItems, setSelectedItems] = useState<Record<string, boolean>>({});

  const handleOpenAddModal = () => {
    setEditingId(null);
    setTemplateName("");
    setTemplateDesc("");
    setModalItems([{ title: "", category: "Work", priority: "medium", notes: "" }]);
    setCreationMode("manual");
    setImportedData(null);
    setShowFormatGuide(false);
    setShowModal(true);
  };

  const handleOpenEditModal = (template: GoalTemplate) => {
    setEditingId(template.id);
    setTemplateName(template.name);
    setTemplateDesc(template.description || "");
    setModalItems((template.items || []).map(item => ({
      id: item.id,
      title: item.title,
      category: item.category as any,
      priority: item.priority as Priority,
      notes: item.notes
    })));
    setCreationMode("manual");
    setImportedData(null);
    setShowFormatGuide(false);
    setShowModal(true);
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
        setModalItems(parsed.items);
        setImportedData(parsed);
        toast.success(`Loaded goal template configuration: "${parsed.name}" with ${parsed.items.length} items!`);
      } catch (err) {
        toast.error("Failed to parse .txt file. Check format.");
      }
    };
    reader.readAsText(file);
  };

  const addGoalRow = () => {
    setModalItems(prev => [...prev, { title: "", category: "Work", priority: "medium", notes: "" }]);
  };

  const removeGoalRow = (index: number) => {
    setModalItems(prev => prev.filter((_, i) => i !== index));
  };

  const updateGoalRow = (index: number, field: string, value: any) => {
    setModalItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) {
      toast.error("Template name is required");
      return;
    }

    const validItems = modalItems.filter(item => item.title.trim());
    if (validItems.length === 0) {
      toast.error("At least one goal with a title is required");
      return;
    }

    if (editingId) {
      updateTemplate(editingId, templateName, templateDesc, validItems);
      toast.success("Template updated!");
    } else {
      addTemplate(templateName, templateDesc, validItems);
      toast.success("Template created!");
    }

    setShowModal(false);
  };

  const toggleTemplateExpand = (id: string) => {
    setExpandedTemplates(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleItemSelection = (itemId: string) => {
    setSelectedItems(prev => ({ ...prev, [itemId]: prev[itemId] === false ? true : false }));
  };

  const isItemSelected = (itemId: string) => {
    return selectedItems[itemId] !== false; // checked by default
  };

  const handleAddSelectedToToday = async (template: GoalTemplate) => {
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const itemsToAdd = (template.items || []).filter(item => isItemSelected(item.id));
    
    if (itemsToAdd.length === 0) {
      toast.error("Select at least one goal to add");
      return;
    }

    for (const item of itemsToAdd) {
      addGoal({
        title: item.title,
        category: item.category,
        priority: item.priority,
        notes: item.notes,
        completed: false,
        date: todayStr,
        status: "todo"
      });
      await new Promise(resolve => setTimeout(resolve, 150));
    }

    toast.success(`Successfully added ${itemsToAdd.length} goal(s) to Today`);
  };

  // Filter templates
  const filteredTemplates = templates.filter(t => {
    const query = searchQuery.toLowerCase();
    const nameMatch = t.name.toLowerCase().includes(query);
    const descMatch = (t.description || "").toLowerCase().includes(query);
    const itemMatch = (t.items || []).some(item => 
      item.title.toLowerCase().includes(query) || 
      item.notes.toLowerCase().includes(query)
    );
    return nameMatch || descMatch || itemMatch;
  });

  return (
    <Layout title="Goal Templates">
      <div className="p-6 max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-foreground">Goal Templates</h1>
            <p className="text-sm text-muted-foreground mt-1">Create routines or focus lists to quickly add multiple tasks to your day.</p>
          </div>
          <button 
            onClick={handleOpenAddModal}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-2.5 px-4 rounded-lg transition flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus size={20} /> New Template
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search templates or template goals..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-card border border-border rounded-lg outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all text-foreground"
          />
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.length === 0 ? (
            <div className="col-span-full text-center py-20 text-muted-foreground bg-card rounded-xl border border-dashed border-border">
              <p className="italic">No templates found. Click "New Template" to start.</p>
            </div>
          ) : (
            filteredTemplates.map(t => {
              const isExpanded = !!expandedTemplates[t.id];
              const goalCount = (t.items || []).length;
              
              return (
                <div 
                  key={t.id} 
                  className={`bg-card rounded-xl shadow-sm border border-border overflow-hidden transition-all flex flex-col justify-between ${
                    isExpanded ? "ring-1 ring-primary/20" : ""
                  }`}
                >
                  <div className="p-6 space-y-4">
                    {/* Header */}
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <h3 className="font-extrabold text-lg text-foreground leading-snug">{t.name}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">{goalCount} {goalCount === 1 ? "goal" : "goals"}</p>
                      </div>
                      
                      {/* Action buttons */}
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => handleOpenEditModal(t)}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition cursor-pointer"
                          title="Edit template"
                        >
                          <Pencil size={15} />
                        </button>
                        <button 
                          onClick={() => {
                            setConfirmTitle("Delete Template");
                            setConfirmDesc(`Are you sure you want to delete the template "${t.name}" permanently? This cannot be undone.`);
                            setConfirmAction(() => () => {
                              deleteTemplate(t.id);
                              toast.success("Template deleted");
                            });
                            setConfirmOpen(true);
                          }}
                          className="p-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition cursor-pointer"
                          title="Delete template"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Description */}
                    {t.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {t.description}
                      </p>
                    )}

                    {/* Expand/Collapse Toggle */}
                    <button
                      onClick={() => toggleTemplateExpand(t.id)}
                      className="w-full flex items-center justify-between py-2 text-xs font-semibold border-t border-border/60 text-muted-foreground hover:text-foreground transition cursor-pointer"
                    >
                      <span>{isExpanded ? "Hide Goals" : "View Goals"}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    {/* Goals List (Collapsible) */}
                    {isExpanded && (
                      <div className="space-y-3 pt-2 max-h-60 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {(t.items || []).map(item => {
                          const isChecked = isItemSelected(item.id);
                          return (
                            <div 
                              key={item.id} 
                              onClick={() => toggleItemSelection(item.id)}
                              className="flex items-start gap-3 p-2 bg-muted/40 hover:bg-muted/80 rounded-lg border border-border/40 transition cursor-pointer"
                            >
                              <div className="mt-0.5 text-muted-foreground hover:text-foreground">
                                {isChecked ? (
                                  <CheckSquare size={16} className="text-primary fill-primary/10" />
                                ) : (
                                  <Square size={16} />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-xs font-semibold text-foreground ${!isChecked ? "line-through opacity-50" : ""}`}>
                                  {item.title}
                                </p>
                                <div className="flex gap-2 items-center mt-1 flex-wrap">
                                  <PriorityBadge priorityId={item.priority as any} customConfig={customConfig} />
                                  <span className="text-[9px] px-1 bg-background text-muted-foreground rounded uppercase font-semibold border border-border/80">
                                    {item.category}
                                  </span>
                                </div>
                                {item.notes && (
                                  <p className="text-[10px] text-muted-foreground italic mt-0.5 line-clamp-1">{item.notes}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Add to Today Button */}
                        <button
                          onClick={() => handleAddSelectedToToday(t)}
                          className="w-full mt-3 bg-primary text-primary-foreground text-xs font-bold py-2 rounded-lg transition hover:bg-primary/95 cursor-pointer"
                        >
                          Add Selected to Today
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Multi-Goal Template Form Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent 
          className="w-[95%] sm:max-w-[650px] p-7 rounded-3xl bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 shadow-2xl overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-h-[90vh]"
        >
          {/* Ambient Background Spotlights */}
          <div className="absolute -top-24 -left-24 w-56 h-56 opacity-15 bg-primary rounded-full blur-[90px] pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-56 h-56 opacity-10 bg-purple-500 rounded-full blur-[90px] pointer-events-none" />

          <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
            <div className="relative w-16 h-16 rounded-2xl border border-primary/30 bg-primary/10 flex items-center justify-center text-primary shadow-lg shrink-0 group overflow-hidden">
              <Sparkles size={24} className="relative z-10 animate-bounce duration-1000 text-primary" />
            </div>
            <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">
              {editingId ? "Edit Goal Template" : "Create Goal Template"}
            </DialogTitle>
            <p className="text-xs text-muted-foreground max-w-xs">
              Define a reusable checklist of goals to quickly insert into your daily tracking board.
            </p>
          </DialogHeader>

          {/* Tab Switcher */}
          <div className="relative z-10 flex p-1 bg-muted/20 border border-border/10 rounded-2xl gap-1 mt-1 mb-3 shrink-0">
            <button
              type="button"
              onClick={() => setCreationMode("manual")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all duration-300 cursor-pointer ${
                creationMode === "manual"
                  ? "bg-primary text-primary-foreground shadow-md scale-100"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/10 scale-95"
              }`}
            >
              Default Goals
            </button>
            <button
              type="button"
              onClick={() => setCreationMode("import")}
              className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all duration-300 cursor-pointer ${
                creationMode === "import"
                  ? "bg-primary text-primary-foreground shadow-md scale-100"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/10 scale-95"
              }`}
            >
              Import Pipeline (.txt)
            </button>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
            {/* Template Basic Info */}
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 mb-1">Template Name</label>
                <input 
                  type="text" 
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  required 
                  className="w-full px-3 py-2 bg-muted/15 border border-border/80 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-xl outline-none text-foreground text-sm font-semibold transition-all h-11" 
                  placeholder="e.g. Morning Routine, Project Kickoff"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 mb-1">Description (Optional)</label>
                <textarea 
                  value={templateDesc}
                  onChange={(e) => setTemplateDesc(e.target.value)}
                  rows={2} 
                  className="w-full px-3 py-2 bg-muted/15 border border-border/80 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-xl outline-none text-foreground text-sm resize-none transition-all"
                  placeholder="e.g. Actions to complete every Monday morning..."
                />
              </div>
            </div>

            {creationMode === "manual" ? (
              /* Dynamic Goal Rows */
              <div className="space-y-4 border-t border-border/20 pt-4 animate-in fade-in-50 duration-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Template Goals ({modalItems.length})</h3>
                  <button
                    type="button"
                    onClick={addGoalRow}
                    className="text-xs text-primary bg-primary/10 border border-primary/20 font-bold px-3 py-1.5 rounded-lg transition hover:bg-primary/20 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={14} /> Add Goal
                  </button>
                </div>

                <div className="space-y-4">
                  {modalItems.map((item, index) => (
                    <div 
                      key={index} 
                      className="p-4 bg-muted/30 border border-border rounded-xl space-y-3 relative group"
                    >
                      <div className="flex justify-between items-center gap-4">
                        <span className="text-xs font-bold text-muted-foreground">Goal #{index + 1}</span>
                        {modalItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeGoalRow(index)}
                            className="text-destructive hover:bg-destructive/10 p-1 rounded-lg transition cursor-pointer"
                            title="Remove goal"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Goal Title</label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) => updateGoalRow(index, "title", e.target.value)}
                            required
                            placeholder="e.g. Plan priorities"
                            className="w-full px-3 py-1.5 text-xs bg-background border border-input focus:border-primary rounded-lg outline-none text-foreground transition-all"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Category</label>
                            <Select 
                              value={item.category} 
                              onValueChange={(val: any) => updateGoalRow(index, "category", val)}
                            >
                              <SelectTrigger className="w-full bg-background text-foreground h-8 text-xs">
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
                            <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Priority</label>
                            <Select 
                              value={item.priority} 
                              onValueChange={(val: any) => updateGoalRow(index, "priority", val)}
                            >
                              <SelectTrigger className="w-full bg-background text-foreground h-8 text-xs">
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
                          <label className="block text-[10px] uppercase font-bold text-muted-foreground mb-1">Notes (Optional)</label>
                          <input
                            type="text"
                            value={item.notes}
                            onChange={(e) => updateGoalRow(index, "notes", e.target.value)}
                            placeholder="e.g. Focus on draft progress"
                            className="w-full px-3 py-1.5 text-xs bg-background border border-input focus:border-primary rounded-lg outline-none text-foreground transition-all"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* AI Prompt Generator & txt file import */
              <div className="space-y-4 border-t border-border/20 pt-4 animate-in fade-in-50 duration-200">
                <div className="space-y-2 bg-muted/20 border border-border/10 rounded-2xl p-3.5 animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1">
                      <Sparkles size={11} className="text-primary animate-pulse" />
                      Chatbot Prompt Generator
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`Convert my routine checklist or goal list into a formatted Hactiq goal template configuration file.
Ensure that every goal has a title, category (Work, Health, Personal, Learning, or Other), and priority (low, medium, or high).

Use the following exact formatting:

Template: Template Name
Description: Template Description

Goal: First Goal Title
Category: Work
Priority: high
Notes: Any extra notes or description of the goal

Goal: Second Goal Title
Category: Health
Priority: medium

Goal: Third Goal Title
Category: Personal
Priority: low
Notes: Notes...

Here is my checklist/routine:
[PASTE YOUR CHECKLIST OR ROUTINE HERE]`);
                        toast.success("Chatbot prompt copied to clipboard!");
                      }}
                      className="text-[10px] font-bold text-primary hover:underline cursor-pointer flex items-center gap-0.5 bg-primary/10 px-2 py-0.5 rounded-lg border border-primary/20"
                    >
                      Copy Prompt
                    </button>
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-relaxed">
                    Copy this prompt and paste it into <strong>ChatGPT, Claude, or Gemini</strong> along with your checklist of goals. It will format your template exactly as needed. Save the response as a <strong>.txt</strong> file and upload it below!
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] uppercase font-bold text-muted-foreground block">Import .txt Configuration File</label>
                    <button
                      type="button"
                      onClick={() => setShowFormatGuide(!showFormatGuide)}
                      className="text-[9px] text-primary font-bold hover:underline cursor-pointer"
                    >
                      {showFormatGuide ? "Hide Format Guide" : "Show Format Guide"}
                    </button>
                  </div>
                  <input
                    type="file"
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="w-full text-xs text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-primary file:text-primary-foreground cursor-pointer bg-background border border-input focus:border-primary rounded-lg outline-none h-10 p-1"
                  />
                  
                  {showFormatGuide && (
                    <div className="bg-muted/30 border border-border/40 p-3 rounded-2xl space-y-1.5 text-[10px] text-muted-foreground leading-relaxed animate-in slide-in-from-top-2 duration-200 select-text">
                      <span className="font-extrabold text-foreground uppercase tracking-wider block">Expected .txt Format Guidelines:</span>
                      <pre className="text-[8px] font-mono bg-black/25 p-2 rounded-lg overflow-x-auto text-foreground/85 leading-normal">
{`Template: Template Name
Description: Template Description

Goal: First Goal Title
Category: Work
Priority: high
Notes: Any extra notes

Goal: Second Goal Title
Category: Health
Priority: medium`}
                      </pre>
                    </div>
                  )}
                </div>

                {importedData && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 space-y-2 text-xs animate-in fade-in-50 zoom-in-95 duration-200">
                    <div className="flex justify-between items-center border-b border-emerald-500/10 pb-2">
                      <span className="font-extrabold text-emerald-500 uppercase tracking-wider text-[10px]">Loaded Template Specs</span>
                      <button 
                        onClick={() => {
                          setImportedData(null);
                          setTemplateName("");
                          setTemplateDesc("");
                          setModalItems([{ title: "", category: "Work", priority: "medium", notes: "" }]);
                        }}
                        className="text-emerald-500 hover:text-emerald-400 p-0.5"
                        type="button"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div className="space-y-1 text-foreground/90">
                      <div><strong className="text-muted-foreground">Name:</strong> {templateName}</div>
                      {templateDesc && <div><strong className="text-muted-foreground">Description:</strong> {templateDesc}</div>}
                      <div>
                        <strong className="text-muted-foreground">Items to Import:</strong> {importedData.items.length} goals total.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>

          <DialogFooter className="gap-2.5 sm:gap-0 pt-4 border-t border-border/20 flex-col-reverse sm:flex-row mt-4 relative z-10">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowModal(false)}
              className="flex-1 cursor-pointer font-bold rounded-xl h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-2.5 rounded-xl transition cursor-pointer text-sm h-11"
            >
              {editingId ? "Save Changes" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMATION DIALOG */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-[400px] bg-card border-border p-6 rounded-2xl flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-foreground">
              {confirmTitle}
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {confirmDesc}
          </p>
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
