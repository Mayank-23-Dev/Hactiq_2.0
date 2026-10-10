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
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-extrabold text-foreground">Habits</h1>
          <button 
            onClick={() => setShowAddModal(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-2 px-4 rounded-lg transition flex items-center gap-2"
          >
            <Plus size={20} /> New Habit
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {streakGoals.length === 0 ? (
            <div className="col-span-full text-center py-20 text-muted-foreground italic">No habits created.</div>
          ) : (
            streakGoals.map(sg => {
              const { completed, total, percentage } = getProgress(sg.id);
              return (
                <div 
                  key={sg.id} 
                  className={`bg-card/70 border border-border backdrop-blur-md p-6 rounded-2xl relative shadow-xl hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_8px_30px_rgba(99,102,241,0.12)] transition-all duration-300 ${!sg.active ? "opacity-60" : ""}`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-lg text-foreground">{sg.title}</h3>
                    <div className="flex gap-1">
                      <button 
                        onClick={() => handleOpenEditModal(sg)}
                        className="p-1.5 text-muted-foreground hover:bg-accent rounded-md transition"
                        title="Edit Habit"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => updateStreakGoal(sg.id, { active: !sg.active })}
                        className="p-1.5 text-muted-foreground hover:bg-accent rounded-md transition"
                        title={sg.active ? "Pause Generation" : "Resume"}
                      >
                        {sg.active ? <Pause size={16} /> : <Play size={16} />}
                      </button>
                      <button 
                        onClick={() => {
                          setConfirmTitle("Delete Streak");
                          setConfirmDesc(`Are you sure you want to delete the habit streak "${sg.title}"? Future uncompleted goals will be permanently removed.`);
                          setConfirmAction(() => () => {
                            deleteStreakGoal(sg.id);
                            toast.success("Streak deleted");
                          });
                          setConfirmOpen(true);
                        }}
                        className="p-1.5 text-destructive hover:bg-destructive/10 rounded-md transition cursor-pointer"
                        title="Delete Streak"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mb-4">
                    <PriorityBadge priorityId={sg.priority} customConfig={customConfig} />
                    <span className="text-xs text-muted-foreground bg-accent px-2 py-0.5 rounded flex items-center gap-1">
                      <Repeat size={10}/> {sg.frequency}
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground mb-4 space-y-1">
                    <div className="flex items-center gap-1"><CalendarIcon size={12}/> {sg.startDate} to {sg.endDate}</div>
                    <div className="flex items-center gap-1"><Target size={12}/> {completed} / {total} days completed</div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
                    <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${percentage}%` }}></div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {showAddModal && createPortal(
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-2xl max-w-lg w-full p-6 border border-border max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">New Streak Goal</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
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
              
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 py-2 bg-secondary text-secondary-foreground rounded-lg transition">Cancel</button>
                <button type="submit" className="flex-1 bg-primary text-primary-foreground font-bold py-2 rounded-lg transition">Create Streak</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* EDIT HABIT MODAL */}
      {editingStreak && createPortal(
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-2xl max-w-lg w-full p-6 border border-border max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">Edit Habit</h2>
            <form onSubmit={handleEditSubmit} className="space-y-4">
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
              
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setEditingStreak(null)} className="flex-1 py-2 bg-secondary text-secondary-foreground rounded-lg transition">Cancel</button>
                <button type="submit" className="flex-1 bg-primary text-primary-foreground font-bold py-2 rounded-lg transition">Save Changes</button>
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