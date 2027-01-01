import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Layout } from "../Layout";
import { useApp, Priority, StreakGoal } from "../../store";
import { Plus, Trash2, Calendar as CalendarIcon, Target, Play, Pause, Repeat, Edit2 } from "lucide-react";
import { toast } from "sonner";
import { format, addMonths, subMonths } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PriorityBadge } from "./Shared";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  PageContainer,
  PageHeader,
  CleanEmptyState,
} from "../../../components/desktop/PageShell";

const parseDateString = (dateStr: string) => {
  if (!dateStr) return undefined;
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export function StreakGoals() {
  const { streakGoals, addStreakGoal, updateStreakGoal, deleteStreakGoal, goals, customConfig } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);

  // Edit habit state
  const [editingStreak, setEditingStreak] = useState<StreakGoal | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editPriority, setEditPriority] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editFrequency, setEditFrequency] = useState<StreakGoal["frequency"]>("daily");
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editCustomDays, setEditCustomDays] = useState<number[]>([]);
  const [isEditStartOpen, setIsEditStartOpen] = useState(false);
  const [isEditEndOpen, setIsEditEndOpen] = useState(false);

  // Confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDesc, setConfirmDesc] = useState("");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("");
  const [notes, setNotes] = useState("");
  const [frequency, setFrequency] = useState<StreakGoal["frequency"]>("daily");

  const [isStartOpen, setIsStartOpen] = useState(false);
  const [isEndOpen, setIsEndOpen] = useState(false);

  // Initialize with custom defaults
  useEffect(() => {
    if (!category && customConfig.categories.length > 0) {
      setCategory(customConfig.categories[0].id);
    }
    if (!priority && customConfig.priorities.length > 0) {
      setPriority(customConfig.priorities[0].id);
    }
  }, [customConfig, category, priority]);
  
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(format(addMonths(new Date(), 1), "yyyy-MM-dd"));
  const [customDays, setCustomDays] = useState<number[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (new Date(startDate) > new Date(endDate)) {
      return toast.error("End date must be after start date.");
    }
    if (frequency === "custom" && customDays.length === 0) {
      return toast.error("Select at least one day for custom frequency.");
    }

    addStreakGoal({ 
      title, 
      category, 
      priority, 
      notes, 
      startDate, 
      endDate, 
      frequency, 
      customDays: frequency === "custom" ? customDays : undefined,
      active: true 
    });
    
    setShowAddModal(false);
    setTitle("");
    setNotes("");
    toast.success("Streak Goal created! Instances generated.");
  };

  const toggleDay = (dayIndex: number) => {
    setCustomDays(prev => 
      prev.includes(dayIndex) ? prev.filter(d => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const handleOpenEditModal = (sg: StreakGoal) => {
    setEditingStreak(sg);
    setEditTitle(sg.title);
    setEditCategory(sg.category);
    setEditPriority(sg.priority);
    setEditNotes(sg.notes || "");
    setEditFrequency(sg.frequency);
    setEditStartDate(sg.startDate);
    setEditEndDate(sg.endDate);
    setEditCustomDays(sg.customDays || []);
  };

  const toggleEditDay = (dayIndex: number) => {
    setEditCustomDays(prev => 
      prev.includes(dayIndex) ? prev.filter(d => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStreak) return;
    if (new Date(editStartDate) > new Date(editEndDate)) {
      return toast.error("End date must be after start date.");
    }
    if (editFrequency === "custom" && editCustomDays.length === 0) {
      return toast.error("Select at least one day for custom frequency.");
    }

    updateStreakGoal(editingStreak.id, { 
      title: editTitle, 
      category: editCategory, 
      priority: editPriority, 
      notes: editNotes, 
      startDate: editStartDate, 
      endDate: editEndDate, 
      frequency: editFrequency, 
      customDays: editFrequency === "custom" ? editCustomDays : undefined
    });
    
    setEditingStreak(null);
    toast.success("Habit updated successfully!");
  };

  // Helper to calculate progress
  const getProgress = (streakId: string) => {
    const streakInstances = goals.filter(g => g.streakId === streakId);
    const completed = streakInstances.filter(g => g.completed).length;
    const total = streakInstances.length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percentage };
  };

  const daysOfWeek = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <Layout title="Habits">
      <PageContainer>
        <PageHeader
          title="Habits"
          subtitle="Recurring routines tracked automatically in Today and Insights."
          badge={streakGoals.length > 0 ? `${streakGoals.length}` : undefined}
          actions={
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer"
            >
              <Plus size={14} strokeWidth={1.8} /> Add habit
            </button>
          }
        />

        {streakGoals.length === 0 ? (
          <div className="dub-card py-14 px-6 text-center space-y-4">
            <div className="space-y-1.5">
              <p className="text-[14px] font-medium text-foreground">No habits yet</p>
              <p className="text-[12px] text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Start with a quick preset below or click Add habit above.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {["Read 10 pages", "Exercise 30 min", "Journal 5 min"].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setTitle(preset);
                    setFrequency("daily");
                    setShowAddModal(true);
                  }}
                  className="h-7 px-3 rounded-full border border-border bg-card hover:bg-muted text-[12px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {streakGoals.map((sg) => {
              const { completed, total, percentage } = getProgress(sg.id);
              return (
                <div
                  key={sg.id}
                  className={`dub-card overflow-hidden flex flex-col justify-between transition-colors ${!sg.active ? "opacity-60" : ""}`}
                >
                  <div className="p-5 space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <h3 className="text-[14px] font-medium text-foreground leading-snug">
                        {sg.title}
                      </h3>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(sg)}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-[6px] transition cursor-pointer"
                          title="Edit habit"
                        >
                          <Edit2 size={13} strokeWidth={1.6} />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStreakGoal(sg.id, { active: !sg.active })}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-[6px] transition cursor-pointer"
                          title={sg.active ? "Pause" : "Resume"}
                        >
                          {sg.active ? <Pause size={13} strokeWidth={1.6} /> : <Play size={13} strokeWidth={1.6} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmTitle("Delete Habit");
                            setConfirmDesc(`Are you sure you want to delete "${sg.title}"? Future uncompleted goals will be permanently removed.`);
                            setConfirmAction(() => () => {
                              deleteStreakGoal(sg.id);
                              toast.success("Habit deleted");
                            });
                            setConfirmOpen(true);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] transition cursor-pointer"
                          title="Delete habit"
                        >
                          <Trash2 size={13} strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <PriorityBadge priorityId={sg.priority} customConfig={customConfig} />
                      <span className="text-[11px] font-medium text-muted-foreground border border-border bg-muted/40 px-2 py-0.5 rounded-full inline-flex items-center gap-1 capitalize">
                        <Repeat size={10} strokeWidth={1.6} /> {sg.frequency}
                      </span>
                    </div>
                  </div>

                  <div className="px-5 py-3 border-t border-border bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono tabular-nums">
                      <span>{completed}/{total} days</span>
                      <span>{percentage}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-[3px] overflow-hidden">
                      <div
                        className="bg-[#16a34a] h-full rounded-full transition-all duration-300"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PageContainer>

      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100] flex items-center justify-center p-4" onClick={() => setShowAddModal(false)}>
          <div className="dub-card shadow-2xl max-w-md w-full overflow-hidden max-h-[88vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 pt-5 pb-4 border-b border-border">
              <h2 className="text-[16px] font-medium text-foreground">New habit</h2>
            </div>
            <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3.5 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium mb-1">Title</label>
                <input 
                  type="text" 
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none" 
                  placeholder="e.g. Read 10 pages"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Start Date</label>
                  <Popover open={isStartOpen} onOpenChange={setIsStartOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-10 px-3 py-2 bg-background border border-input rounded-lg",
                          !startDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                        {startDate ? format(parseDateString(startDate)!, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[110]" align="start">
                      <Calendar
                        mode="single"
                        selected={parseDateString(startDate)}
                        fromDate={subMonths(new Date(), 13)}
                        onSelect={(date) => {
                          if (date) {
                            setStartDate(format(date, "yyyy-MM-dd"));
                            setIsStartOpen(false);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">End Date</label>
                  <Popover open={isEndOpen} onOpenChange={setIsEndOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-10 px-3 py-2 bg-background border border-input rounded-lg",
                          !endDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                        {endDate ? format(parseDateString(endDate)!, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[110]" align="start">
                      <Calendar
                        mode="single"
                        selected={parseDateString(endDate)}
                        onSelect={(date) => {
                          if (date) {
                            setEndDate(format(date, "yyyy-MM-dd"));
                            setIsEndOpen(false);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Frequency</label>
                <Select value={frequency} onValueChange={(val: any) => setFrequency(val)}>
                  <SelectTrigger className="w-full mb-2">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
                    <SelectItem value="weekends">Weekends (Sat-Sun)</SelectItem>
                    <SelectItem value="custom">Custom Days</SelectItem>
                  </SelectContent>
                </Select>
                
                {frequency === "custom" && (
                  <div className="flex gap-2 mt-2">
                    {daysOfWeek.map((day, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                          customDays.includes(idx) ? "bg-primary text-primary-foreground" : "bg-accent text-muted-foreground border border-border"
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2} 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none"
                />
              </div>
              
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setShowAddModal(false)} className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer">Cancel</button>
                <button type="submit" className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer">Create habit</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* EDIT HABIT MODAL */}
      {editingStreak && createPortal(
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[100] flex items-center justify-center p-4" onClick={() => setEditingStreak(null)}>
          <div className="dub-card shadow-2xl max-w-md w-full overflow-hidden max-h-[88vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-6 pt-5 pb-4 border-b border-border">
              <h2 className="text-[16px] font-medium text-foreground">Edit habit</h2>
            </div>
            <form onSubmit={handleEditSubmit} className="px-6 py-4 space-y-3.5 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium mb-1">Title</label>
                <input 
                  type="text" 
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none" 
                  placeholder="e.g. Read 10 pages"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
                  <Select value={editCategory} onValueChange={setEditCategory}>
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
                  <Select value={editPriority} onValueChange={setEditPriority}>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Start Date</label>
                  <Popover open={isEditStartOpen} onOpenChange={setIsEditStartOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-10 px-3 py-2 bg-background border border-input rounded-lg",
                          !editStartDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                        {editStartDate ? format(parseDateString(editStartDate)!, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[110]" align="start">
                      <Calendar
                        mode="single"
                        selected={parseDateString(editStartDate)}
                        fromDate={subMonths(new Date(), 13)}
                        onSelect={(date) => {
                          if (date) {
                            setEditStartDate(format(date, "yyyy-MM-dd"));
                            setIsEditStartOpen(false);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">End Date</label>
                  <Popover open={isEditEndOpen} onOpenChange={setIsEditEndOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-10 px-3 py-2 bg-background border border-input rounded-lg",
                          !editEndDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                        {editEndDate ? format(parseDateString(editEndDate)!, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 z-[110]" align="start">
                      <Calendar
                        mode="single"
                        selected={parseDateString(editEndDate)}
                        onSelect={(date) => {
                          if (date) {
                            setEditEndDate(format(date, "yyyy-MM-dd"));
                            setIsEditEndOpen(false);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Frequency</label>
                <Select value={editFrequency} onValueChange={(val: any) => setEditFrequency(val)}>
                  <SelectTrigger className="w-full mb-2">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
                    <SelectItem value="weekends">Weekends (Sat-Sun)</SelectItem>
                    <SelectItem value="custom">Custom Days</SelectItem>
                  </SelectContent>
                </Select>
                
                {editFrequency === "custom" && (
                  <div className="flex gap-2 mt-2">
                    {daysOfWeek.map((day, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleEditDay(idx)}
                        className={`w-8 h-8 rounded-full text-xs font-bold transition-colors ${
                          editCustomDays.includes(idx) ? "bg-primary text-primary-foreground" : "bg-accent text-muted-foreground border border-border"
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea 
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={2} 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg outline-none"
                  placeholder="Additional notes or motivation..."
                />
              </div>
              
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setEditingStreak(null)} className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer">Cancel</button>
                <button type="submit" className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer">Save changes</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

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