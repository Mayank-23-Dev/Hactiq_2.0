import { useState, useEffect, useMemo } from "react";
import { X, Trash2, Plus, Check, Calendar as CalendarIcon, Tag, User, Paperclip, MessageSquare, ChevronDown, ChevronUp, Send, Clock } from "lucide-react";
import { toast } from "sonner";
import { useApp, Task, Priority } from "../store";
import { useAuth } from "../../contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface TaskDetailProps {
  task: Task;
  onClose: () => void;
}

const PRIORITY_CONFIG: Record<Priority, { label: string; color: string; bg: string }> = {
  low: { label: "Low", color: "#10b981", bg: "#10b98118" },
  medium: { label: "Medium", color: "#f59e0b", bg: "#f59e0b18" },
  high: { label: "High", color: "#ef4444", bg: "#ef444418" },
};

const DEFAULT_ASSIGNEES = [
  { id: "AC", name: "Alex Carter", role: "UX Designer" },
  { id: "BK", name: "Billie King", role: "Frontend Dev" },
  { id: "CL", name: "Chris Lee", role: "Backend Dev" },
  { id: "DM", name: "Dani Miller", role: "Product Manager" },
  { id: "EW", name: "Eli Wong", role: "DevOps Eng" },
];

const DEFAULT_LABELS = [
  { id: "Design", name: "Design", color: "#6366f1" },
  { id: "UX", name: "UX", color: "#8b5cf6" },
  { id: "Backend", name: "Backend", color: "#3b82f6" },
  { id: "Security", name: "Security", color: "#ef4444" },
  { id: "Docs", name: "Docs", color: "#14b8a6" },
  { id: "DevOps", name: "DevOps", color: "#f59e0b" },
  { id: "Bug", name: "Bug", color: "#ef4444" },
  { id: "Mobile", name: "Mobile", color: "#ec4899" },
  { id: "Frontend", name: "Frontend", color: "#f97316" },
  { id: "Marketing", name: "Marketing", color: "#10b981" },
];

const RANDOM_COLORS = ["#6366f1", "#8b5cf6", "#3b82f6", "#ef4444", "#14b8a6", "#f59e0b", "#ec4899", "#10b981", "#6b7280"];

export function TaskDetail({ task, onClose }: TaskDetailProps) {
  const { 
    boards, 
    columns, 
    moveTask, 
    updateTask, 
    deleteTask, 
    getAvatarColor, 
    customConfig, 
    updateCustomConfig,
    boardMembers,
    fetchBoardMembers,
    taskComments,
    fetchTaskComments,
    addTaskComment,
    deleteTaskComment
  } = useApp();

  const { uid, userProfile } = useAuth();

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || "");
  const [priority, setPriority] = useState<Priority>(task.priority || "medium");
  const [dueDate, setDueDate] = useState(task.dueDate || "");
  const [noDueDate, setNoDueDate] = useState(!task.dueDate);
  const [assignees, setAssignees] = useState<string[]>(task.assignees || []);
  const [labels, setLabels] = useState<string[]>(task.labels || []);
  const [subtasks, setSubtasks] = useState(task.subtasks || []);
  const [newSubtask, setNewSubtask] = useState("");
  
  // Task Comments State
  const [commentText, setCommentText] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);

  const [showAssigneeMenu, setShowAssigneeMenu] = useState(false);
  const [showLabelMenu, setShowLabelMenu] = useState(false);
  const [showPriorityMenu, setShowPriorityMenu] = useState(false);
  const [showStageMenu, setShowStageMenu] = useState(false);

  // New inline label creator state
  const [newLabelName, setNewLabelName] = useState("");
  const [selectedNewLabelColor, setSelectedNewLabelColor] = useState(RANDOM_COLORS[0]);

  // Retrieve parent workspace information dynamically for custom theme rendering
  const board = useMemo(() => {
    return boards.find(b => b.id === task.boardId);
  }, [boards, task.boardId]);

  const themeColor = useMemo(() => {
    return board?.color || "#6366f1";
  }, [board]);

  const boardColumns = useMemo(() => {
    return columns.filter(c => c.boardId === task.boardId);
  }, [columns, task.boardId]);

  const currentColumn = useMemo(() => {
    return boardColumns.find(c => c.id === task.columnId);
  }, [boardColumns, task.columnId]);

  // Load comments and board members on open
  useEffect(() => {
    fetchTaskComments(task.id);
    fetchBoardMembers(task.boardId);
  }, [task.id, task.boardId, fetchTaskComments, fetchBoardMembers]);

  const comments = taskComments[task.id] || [];

  // Combine Board Owner + Board Members into Assignees
  const boardCollabs = boardMembers[task.boardId] || [];
  const allConfigAssignees = useMemo(() => {
    const list: { id: string; name: string; role: string; avatar?: string }[] = [];
    const seen = new Set<string>();

    // Add board owner
    const isOwner = !board?.userId || board.userId === uid;
    const ownerName = isOwner ? (userProfile?.name || "You") : (board?.ownerName || "Board Owner");
    const ownerAvatar = isOwner 
      ? (userProfile?.avatar || (userProfile?.name ? userProfile.name.slice(0, 2).toUpperCase() : "ME")) 
      : (board?.ownerAvatar || (board?.ownerName ? board.ownerName.slice(0, 2).toUpperCase() : "OW"));
    const ownerId = board?.userId || uid || "owner";

    list.push({
      id: ownerId,
      name: isOwner ? `${ownerName} (You)` : ownerName,
      role: "Owner",
      avatar: ownerAvatar
    });
    seen.add(ownerId);

    // Add accepted board members
    boardCollabs.forEach(m => {
      const memberId = m.userId || m.email || m.id;
      if (memberId && !seen.has(memberId)) {
        list.push({
          id: memberId,
          name: m.name || m.email || "Collaborator",
          role: m.role === "editor" ? "Editor" : "Viewer",
          avatar: m.avatar || "U"
        });
        seen.add(memberId);
      }
    });

    // Add customConfig assignees fallback
    const fallbackAssignees = customConfig?.assignees || DEFAULT_ASSIGNEES;
    fallbackAssignees.forEach(a => {
      if (!seen.has(a.id)) {
        list.push({
          id: a.id,
          name: a.name,
          role: a.role || "Team Member",
          avatar: a.name.slice(0, 2).toUpperCase()
        });
        seen.add(a.id);
      }
    });

    return list;
  }, [board?.userId, uid, userProfile, boardCollabs, customConfig?.assignees]);

  const allConfigLabels = useMemo(() => {
    const boardId = task.boardId;
    return customConfig?.boardLabels?.[boardId] || [];
  }, [customConfig?.boardLabels, task.boardId]);

  const assigneeDetailsMap = useMemo(() => {
    const map: Record<string, { name: string; role: string }> = {};
    allConfigAssignees.forEach(a => {
      map[a.id] = { name: a.name, role: a.role || "Team Member" };
    });
    return map;
  }, [allConfigAssignees]);

  const labelDetailsMap = useMemo(() => {
    const map: Record<string, { name: string; color: string }> = {};
    allConfigLabels.forEach(l => {
      map[l.id] = { name: l.name, color: l.color || "#6b7280" };
    });
    return map;
  }, [allConfigLabels]);

  // Sync state if task changes
  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description || "");
    setPriority(task.priority || "medium");
    setDueDate(task.dueDate || "");
    setNoDueDate(!task.dueDate);
    setAssignees(task.assignees || []);
    setLabels(task.labels || []);
    setSubtasks(task.subtasks || []);
  }, [task]);

  const handlePostComment = async () => {
    if (!commentText.trim()) return;
    setIsPostingComment(true);
    try {
      await addTaskComment(task.id, commentText);
      setCommentText("");
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleSave = () => {
    updateTask(task.id, { 
      title: title.trim(), 
      description: description.trim(), 
      priority, 
      dueDate: noDueDate ? "" : dueDate, 
      assignees, 
      labels, 
      subtasks 
    });
    toast.success("Task details saved");
    onClose();
  };

  const handleDelete = () => {
    deleteTask(task.id);
    toast.success("Task permanently deleted");
    onClose();
  };

  const addSubtask = () => {
    if (!newSubtask.trim()) return;
    const nextSubtasks = [...subtasks, { id: `s${Date.now()}`, title: newSubtask.trim(), done: false }];
    setSubtasks(nextSubtasks);
    setNewSubtask("");
    updateTask(task.id, { subtasks: nextSubtasks });
  };

  const toggleSubtask = (id: string) => {
    const nextSubtasks = subtasks.map(s => s.id === id ? { ...s, done: !s.done } : s);
    setSubtasks(nextSubtasks);
    updateTask(task.id, { subtasks: nextSubtasks });
  };

  const removeSubtask = (id: string) => {
    const nextSubtasks = subtasks.filter(s => s.id !== id);
    setSubtasks(nextSubtasks);
    updateTask(task.id, { subtasks: nextSubtasks });
  };

  const moveSubtask = (index: number, direction: "up" | "down") => {
    const newSubtasks = [...subtasks];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newSubtasks.length) {
      const temp = newSubtasks[index];
      newSubtasks[index] = newSubtasks[targetIndex];
      newSubtasks[targetIndex] = temp;
      setSubtasks(newSubtasks);
      toast.success("Subtask reordered");
    }
  };

  const toggleAssignee = (aId: string) => {
    setAssignees(prev => prev.includes(aId) ? prev.filter(x => x !== aId) : [...prev, aId]);
  };

  const toggleLabel = (lId: string) => {
    setLabels(prev => prev.includes(lId) ? prev.filter(x => x !== lId) : [...prev, lId]);
  };

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) {
      setDueDate("");
      setNoDueDate(true);
    } else {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      setDueDate(`${year}-${month}-${day}`);
      setNoDueDate(false);
    }
  };

  // Create new label inline directly on the board task details card
  const handleCreateLabelInline = () => {
    if (!newLabelName.trim()) return;
    
    const boardId = task.boardId;
    const labelId = `Label-${Date.now().toString().slice(-4)}`;
    const newLabelItem = {
      id: labelId,
      name: newLabelName.trim(),
      color: selectedNewLabelColor,
    };

    const currentBoardLabels = customConfig?.boardLabels?.[boardId] || [];
    const updatedBoardLabels = {
      ...(customConfig?.boardLabels || {}),
      [boardId]: [...currentBoardLabels, newLabelItem]
    };

    updateCustomConfig({
      boardLabels: updatedBoardLabels
    });

    // Auto-select newly created label for this card
    setLabels(prev => [...prev, labelId]);
    setNewLabelName("");
    toast.success(`Label "${newLabelItem.name}" created for this workspace`);
  };

  const doneCount = subtasks.filter(s => s.done).length;
  const progressPercent = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;
  const pCfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        style={{
          borderColor: `${themeColor}40`,
          boxShadow: `0 0 50px ${themeColor}1a`
        }}
        className="w-[95%] sm:max-w-[640px] max-h-[90vh] p-0 rounded-3xl bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 flex flex-col overflow-hidden"
      >
        {/* Ambient Color Spotlight Glows */}
        <div 
          style={{ backgroundColor: themeColor }}
          className="absolute -top-32 -left-32 w-64 h-64 opacity-15 dark:opacity-10 rounded-full blur-[90px] pointer-events-none z-0" 
        />
        <div 
          style={{ backgroundColor: themeColor }}
          className="absolute -bottom-32 -right-32 w-64 h-64 opacity-10 dark:opacity-[0.06] rounded-full blur-[90px] pointer-events-none z-0" 
        />

        {/* Sticky Header */}
        <DialogHeader className="pl-6.5 pr-12 pt-6.5 pb-4 border-b border-border/10 shrink-0 relative z-10">
          <DialogTitle className="flex items-center gap-3">
            <div 
              style={{
                borderColor: `${themeColor}30`,
                backgroundColor: `${themeColor}15`,
                color: themeColor
              }}
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
            >
              <span className="font-extrabold text-xs select-none">
                {(board?.name || "").trim().slice(0, 2).toUpperCase() || "WS"}
              </span>
            </div>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="text-lg font-black bg-transparent border-0 outline-none focus:outline-none focus:ring-2 focus:ring-[var(--theme-color)]/30 px-2.5 py-1.5 rounded-xl text-foreground placeholder:text-muted-foreground/60 flex-1 min-w-0 transition-all duration-200"
              placeholder="Task Title..."
              style={{ "--theme-color": themeColor } as React.CSSProperties}
            />
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable Dialog Body */}
        <div className="flex-1 overflow-y-auto min-h-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden relative z-10">
          <div className="space-y-6 px-6.5 py-4 pb-6">
            {/* Description */}
            <div className="space-y-2 relative z-10">
              <Label htmlFor="task-desc" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Description</Label>
              <Textarea
                id="task-desc"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Add a detailed description for this task…"
                rows={3}
                className="resize-none leading-relaxed text-sm bg-muted/10 border-border/40 focus:border-transparent focus-visible:ring-[var(--theme-color)]/30 focus-visible:ring-2 focus-visible:ring-offset-0 rounded-xl p-3 transition-all duration-200"
                style={{ "--theme-color": themeColor } as React.CSSProperties}
              />
            </div>

            {/* Priority & Stage Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 relative z-10">
              {/* Priority Picker */}
              <div className="space-y-2 flex flex-col">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Priority</Label>
                <Popover open={showPriorityMenu} onOpenChange={setShowPriorityMenu}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      style={{ 
                        borderColor: `${pCfg.color}40`,
                        backgroundColor: `${pCfg.color}10`,
                        color: pCfg.color
                      }}
                      className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-sm w-full transition cursor-pointer select-none text-left h-11 font-extrabold"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pCfg.color }} />
                        <span>{pCfg.label}</span>
                      </div>
                      <ChevronDown size={14} className="text-muted-foreground" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-1.5 border-border/80 rounded-xl z-[150]" align="start">
                    {(["low", "medium", "high"] as Priority[]).map(p => {
                      const cfg = PRIORITY_CONFIG[p];
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => { setPriority(p); setShowPriorityMenu(false); }}
                          className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs font-semibold hover:bg-accent rounded-lg transition text-foreground"
                        >
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cfg.color }} />
                          {cfg.label}
                          {priority === p && <Check size={13} className="ml-auto text-primary" />}
                        </button>
                      );
                    })}
                  </PopoverContent>
                </Popover>
              </div>

              {/* Workflow Stage Picker */}
              <div className="space-y-2 flex flex-col">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Workflow Stage</Label>
                <Popover open={showStageMenu} onOpenChange={setShowStageMenu}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      style={{ 
                        borderColor: `${themeColor}40`,
                        backgroundColor: `${themeColor}10`,
                        color: themeColor
                      }}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-3 border border-border/40 rounded-xl text-sm w-full transition cursor-pointer select-none text-left h-11 font-extrabold"
                    >
                      <span className="truncate">{currentColumn?.title || "Select Stage"}</span>
                      <ChevronDown size={14} className="text-muted-foreground shrink-0" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-1.5 border-border/80 rounded-xl z-[150]" align="start">
                    {boardColumns.map(col => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          moveTask(task.id, col.id);
                          toast.success(`Task moved to stage: ${col.title}`);
                          setShowStageMenu(false);
                        }}
                        className="flex items-center gap-2.5 w-full px-3 py-2.5 text-xs font-semibold hover:bg-accent rounded-lg transition text-foreground text-left"
                      >
                        <span className="truncate">{col.title}</span>
                        {task.columnId === col.id && <Check size={13} className="ml-auto text-primary shrink-0" />}
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Due Date Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 relative z-10">
              {/* Calendar Due Date */}
              <div className="space-y-2 flex flex-col">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Due Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={noDueDate}
                      className={cn(
                        "w-full justify-start text-left font-semibold h-11 bg-muted/10 border-border/40 rounded-xl select-none cursor-pointer hover:bg-accent",
                        (!dueDate || noDueDate) && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {dueDate && !noDueDate ? (
                        format(new Date(dueDate + "T00:00:00"), "PPP")
                      ) : (
                        <span>No due date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border-border/85 rounded-2xl z-[150]" align="start">
                    <Calendar
                      mode="single"
                      selected={dueDate ? new Date(dueDate + "T00:00:00") : undefined}
                      onSelect={handleDateSelect}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                
                {/* Checkbox */}
                <div className="flex items-center gap-2 mt-1 select-none">
                  <Checkbox
                    id="no-due-date"
                    checked={noDueDate}
                    onCheckedChange={(checked) => {
                      const isChecked = !!checked;
                      setNoDueDate(isChecked);
                      if (isChecked) {
                        setDueDate("");
                      }
                    }}
                    style={{
                      backgroundColor: noDueDate ? themeColor : undefined,
                      borderColor: noDueDate ? themeColor : undefined
                    }}
                    className="cursor-pointer border-border/80 rounded-md"
                  />
                  <label
                    htmlFor="no-due-date"
                    className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 cursor-pointer"
                  >
                    No Due Date
                  </label>
                </div>
              </div>
            </div>

            {/* Assignees Selector */}
            <div className="space-y-2 flex flex-col relative z-10">
              <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Assignees</Label>
              <Popover open={showAssigneeMenu} onOpenChange={setShowAssigneeMenu}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="flex items-center justify-between gap-2.5 px-3.5 py-3 border border-border/40 rounded-xl bg-muted/10 w-full text-sm hover:bg-accent transition cursor-pointer text-left h-auto min-h-11 py-2 font-normal"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <User size={14} className="text-muted-foreground shrink-0" />
                      <div className="flex gap-2 flex-wrap min-w-0">
                        {assignees.length > 0 ? assignees.map(aId => {
                          const details = assigneeDetailsMap[aId] || { name: aId, role: "Team Member" };
                          return (
                            <span 
                              key={aId} 
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-background/80 border border-border/40 text-[10px] font-bold text-foreground"
                            >
                              <span 
                                className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-white font-black shrink-0" 
                                style={{ backgroundColor: getAvatarColor(aId), fontSize: 6 }}
                              >
                                {aId}
                              </span>
                              {details.name}
                            </span>
                          );
                        }) : <span className="text-muted-foreground/70 text-xs font-semibold">Assign cards to team members...</span>}
                      </div>
                    </div>
                    <ChevronDown size={14} className="text-muted-foreground shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2 border-border/80 rounded-2xl max-h-[240px] overflow-y-auto z-[150]" align="start">
                  {allConfigAssignees.map(a => {
                    const details = assigneeDetailsMap[a.id] || { name: a.name, role: "Team Member" };
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAssignee(a.id)}
                        className="flex items-center gap-3 w-full px-3 py-2.5 text-xs hover:bg-accent rounded-xl transition text-foreground text-left"
                      >
                        <span 
                          className="w-7 h-7 rounded-full flex items-center justify-center text-white font-black shrink-0" 
                          style={{ backgroundColor: getAvatarColor(a.id), fontSize: 10 }}
                        >
                          {a.id}
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-extrabold text-foreground truncate">{details.name}</span>
                          <span className="text-[10px] text-muted-foreground truncate">{details.role}</span>
                        </div>
                        {assignees.includes(a.id) && <Check size={13} className="ml-auto text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </PopoverContent>
              </Popover>
            </div>

            {/* Labels Selector */}
            <div className="space-y-2 flex flex-col relative z-10">
              <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Workspace Labels</Label>
              <Popover open={showLabelMenu} onOpenChange={setShowLabelMenu}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="flex items-center justify-between gap-2.5 px-3.5 py-3 border border-border/40 rounded-xl bg-muted/10 w-full text-sm hover:bg-accent transition cursor-pointer text-left h-auto min-h-11 py-2 font-normal"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Tag size={14} className="text-muted-foreground shrink-0" />
                      <div className="flex gap-1.5 flex-wrap min-w-0">
                        {labels.length > 0 ? labels.map(lId => {
                          const details = labelDetailsMap[lId] || { name: lId, color: "#6b7280" };
                          return (
                            <span 
                              key={lId} 
                              className="px-2.5 py-0.5 rounded-full text-white font-bold tracking-wide text-[9px]" 
                              style={{ backgroundColor: details.color }}
                            >
                              {details.name}
                            </span>
                          );
                        }) : <span className="text-muted-foreground/70 text-xs font-semibold">Categorize card with labels...</span>}
                      </div>
                    </div>
                    <ChevronDown size={14} className="text-muted-foreground shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-3 border-border/80 rounded-2xl flex flex-col gap-3.5 z-[150]" align="start">
                  <div className="flex flex-wrap gap-2 max-h-[140px] overflow-y-auto">
                    {allConfigLabels.length > 0 ? allConfigLabels.map(l => {
                      const details = labelDetailsMap[l.id] || { name: l.name, color: l.color || "#6b7280" };
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => toggleLabel(l.id)}
                          className={`px-3 py-1.5 rounded-full text-[10px] text-white font-extrabold tracking-wide transition-all border border-transparent cursor-pointer ${
                            labels.includes(l.id) 
                              ? "opacity-100 border-white shadow-sm ring-2 ring-foreground/20" 
                              : "opacity-55 hover:opacity-85"
                          }`}
                          style={{ backgroundColor: details.color }}
                        >
                          {details.name}
                        </button>
                      );
                    }) : <span className="text-muted-foreground text-xs font-semibold">No labels created for this workspace yet.</span>}
                  </div>

                  {/* Inline Label Creator Section */}
                  <div className="border-t border-border/30 pt-3 space-y-2.5">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">Create Custom Label</span>
                    <div className="flex flex-col gap-2.5">
                      <div className="flex gap-2">
                        <Input
                          value={newLabelName}
                          onChange={e => setNewLabelName(e.target.value)}
                          placeholder="Label name..."
                          className="h-9 text-xs flex-1 rounded-xl"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleCreateLabelInline}
                          disabled={!newLabelName.trim()}
                          style={{ backgroundColor: themeColor }}
                          className="h-9 px-3.5 font-bold text-xs shrink-0 cursor-pointer rounded-xl text-white"
                        >
                          Create
                        </Button>
                      </div>
                      
                      {/* Color picker blocks */}
                      <div className="flex items-center gap-1.5 overflow-x-auto py-1.5 [scrollbar-width:none]">
                        {RANDOM_COLORS.map(color => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setSelectedNewLabelColor(color)}
                            className={`w-6 h-6 rounded-full shrink-0 border-2 border-transparent transition-all ${
                              selectedNewLabelColor === color ? "border-foreground scale-110 shadow-md" : "opacity-75 hover:opacity-100"
                            }`}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            {/* Subtasks (Checklist) */}
            <div className="space-y-3.5 pt-3.5 border-t border-border/10 relative z-10">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80">Subtasks</Label>
                {subtasks.length > 0 && (
                  <span className="text-[10px] text-muted-foreground font-black uppercase tracking-wider">{doneCount}/{subtasks.length} Completed</span>
                )}
              </div>
              
              {subtasks.length > 0 && (
                <div className="w-full bg-muted/40 h-1.5 rounded-full overflow-hidden">
                  <div 
                    style={{ width: `${progressPercent}%`, backgroundColor: themeColor }}
                    className="h-full rounded-full transition-all duration-300"
                  />
                </div>
              )}

              <div className="space-y-2 mt-2">
                {subtasks.map((s, idx) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 p-2.5 bg-card/40 dark:bg-zinc-950/20 border border-border/40 hover:border-border/80 rounded-xl group select-none transition-all duration-150">
                    <div className="flex items-center gap-3 min-w-0">
                      <Checkbox
                        id={`subtask-${s.id}`}
                        checked={s.done}
                        onCheckedChange={() => toggleSubtask(s.id)}
                        style={{
                          backgroundColor: s.done ? themeColor : undefined,
                          borderColor: s.done ? themeColor : undefined,
                        }}
                        className="cursor-pointer border-border/80 rounded-md w-5 h-5 shrink-0 data-[state=checked]:text-white"
                      />
                      <label
                        htmlFor={`subtask-${s.id}`}
                        className={`text-xs font-semibold leading-normal truncate max-w-[280px] sm:max-w-[340px] cursor-pointer ${s.done ? "line-through text-muted-foreground opacity-55" : "text-foreground"}`}
                      >
                        {s.title}
                      </label>
                    </div>
                    
                    {/* Subtask position arrows */}
                    <div className="flex items-center gap-1 shrink-0 select-none">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSubtask(idx, "up")}
                        className="p-1 rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25 transition cursor-pointer"
                        title="Move Subtask Up"
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === subtasks.length - 1}
                        onClick={() => moveSubtask(idx, "down")}
                        className="p-1 rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-25 transition cursor-pointer"
                        title="Move Subtask Down"
                      >
                        <ChevronDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSubtask(s.id)}
                        className="p-1 rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition opacity-100 sm:opacity-0 group-hover:opacity-100 cursor-pointer shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Inline Subtask Input */}
              <div className="flex gap-2 relative z-10">
                <Input
                  value={newSubtask}
                  onChange={e => setNewSubtask(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && addSubtask()}
                  placeholder="What else needs to be done?..."
                  className="bg-muted/10 border-border/40 focus-visible:ring-primary/45 rounded-xl h-10"
                />
                <Button 
                  type="button" 
                  size="icon" 
                  onClick={addSubtask} 
                  style={{ backgroundColor: themeColor }}
                  className="cursor-pointer rounded-xl h-10 w-10 text-white hover:opacity-90 active:scale-95"
                >
                  <Plus size={16} />
                </Button>
              </div>
            </div>

            {/* Task Discussion & Comments */}
            <div className="space-y-3 pt-4 border-t border-border/40 relative z-10">
              <div className="flex items-center justify-between">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                  <MessageSquare size={13} className="text-primary" />
                  Team Discussion ({comments.length})
                </Label>
                <span className="text-[10px] text-muted-foreground">Real-time comments</span>
              </div>

              {/* Comments Feed */}
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic py-3 text-center bg-muted/20 rounded-xl border border-dashed border-border/40">
                    No comments yet. Start the team discussion below!
                  </p>
                ) : (
                  comments.map(c => {
                    const isAuthor = c.userId === uid;
                    const dateFormatted = c.createdAt ? format(new Date(c.createdAt), "MMM d, h:mm a") : "";
                    return (
                      <div 
                        key={c.id} 
                        className={`p-3 rounded-2xl border text-xs space-y-1.5 transition ${
                          isAuthor ? "bg-primary/5 border-primary/20" : "bg-card/60 border-border/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {c.userAvatarUrl ? (
                              <Avatar className="w-6 h-6 shrink-0">
                                <AvatarImage src={c.userAvatarUrl} alt={c.userName} referrerPolicy="no-referrer" className="object-cover" />
                                <AvatarFallback 
                                  className="text-[10px] font-bold text-white"
                                  style={{ backgroundColor: isAuthor ? themeColor : "#64748b" }}
                                >
                                  {c.userAvatar || "U"}
                                </AvatarFallback>
                              </Avatar>
                            ) : (
                              <div 
                                className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] text-white shrink-0"
                                style={{ backgroundColor: isAuthor ? themeColor : "#64748b" }}
                              >
                                {c.userAvatar || "U"}
                              </div>
                            )}
                            <span className="font-bold text-foreground truncate">{c.userName || "Team Member"}</span>
                            <span className="text-[10px] text-muted-foreground shrink-0">{dateFormatted}</span>
                          </div>

                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() => deleteTaskComment(c.id, task.id)}
                              className="text-muted-foreground hover:text-destructive p-1 rounded transition cursor-pointer shrink-0"
                              title="Delete comment"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                        <p className="text-foreground/90 pl-8 leading-relaxed whitespace-pre-wrap">{c.commentText}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Comment Input */}
              <div className="flex gap-2 pt-1">
                <Input
                  value={commentText}
                  onChange={e => setCommentText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handlePostComment();
                    }
                  }}
                  placeholder="Leave a comment or update for the team..."
                  className="bg-muted/10 border-border/40 focus-visible:ring-primary/45 rounded-xl h-10 text-xs flex-1"
                />
                <Button 
                  type="button" 
                  onClick={handlePostComment}
                  disabled={isPostingComment || !commentText.trim()}
                  style={{ backgroundColor: themeColor }}
                  className="cursor-pointer rounded-xl h-10 px-3.5 text-white font-bold text-xs gap-1.5 shrink-0 hover:opacity-90 active:scale-95"
                >
                  <Send size={13} /> Send
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <DialogFooter className="px-6.5 py-4 border-t border-border/10 shrink-0 flex-col-reverse sm:flex-row bg-muted/5 gap-2.5 sm:gap-0 relative z-10">
          <Button
            type="button"
            variant="ghost"
            onClick={handleDelete}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive font-bold sm:mr-auto cursor-pointer w-full sm:w-auto h-11 rounded-xl"
          >
            <Trash2 size={14} className="mr-1.5" /> Delete Card
          </Button>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button type="button" variant="outline" onClick={onClose} className="cursor-pointer flex-1 sm:flex-none font-bold rounded-xl h-11">
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              style={{ backgroundColor: themeColor }}
              className="cursor-pointer flex-1 sm:flex-none text-white font-extrabold rounded-xl h-11 hover:opacity-90 transition shadow-md hover:shadow-lg"
            >
              Save Changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
