// src/app/components/goals/GoalBoard.tsx
import React, { useState, useMemo, useRef, useEffect } from "react";
import { Layout } from "../Layout";
import { useApp, Goal } from "../../store";
import { EditGoalDialog } from "./EditGoalDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { 
  Plus, 
  Trash2, 
  Edit2, 
  Calendar as CalendarIcon, 
  ChevronRight, 
  ChevronLeft, 
  CheckCircle, 
  Circle, 
  Repeat,
  Flame,
  MoreHorizontal
} from "lucide-react";
import { format, subMonths } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { PriorityBadge } from "./Shared";
import { 
  DndContext, 
  closestCorners, 
  pointerWithin,
  rectIntersection,
  CollisionDetection,
  DragEndEvent, 
  DragStartEvent, 
  useDroppable, 
  useSensor, 
  useSensors, 
  PointerSensor, 
  KeyboardSensor,
  DragOverlay
} from "@dnd-kit/core";
import { 
  SortableContext, 
  verticalListSortingStrategy, 
  useSortable,
  sortableKeyboardCoordinates
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { 
  DropdownMenu, 
  DropdownMenuTrigger, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent
} from "@/app/components/ui/dropdown-menu";
import { toast } from "sonner";

// Helpers for card details
const getChecklistProgress = (notes: string) => {
  if (!notes) return null;
  const lines = notes.split("\n");
  const checklistLines = lines.filter(line => /^\s*-\s*\[[ xX]\]/.test(line));
  if (checklistLines.length === 0) return null;
  const completed = checklistLines.filter(line => /^\s*-\s*\[[xX]\]/.test(line)).length;
  const total = checklistLines.length;
  return { completed, total, percent: Math.round((completed / total) * 100) };
};

const getStreakInfoForCard = (streakId: string | undefined, streakGoals: any[], goals: Goal[], dateStr: string) => {
  if (!streakId) return null;
  const streak = streakGoals.find(s => s.id === streakId);
  if (!streak) return null;
  
  const streakInstances = goals
    .filter(g => g.streakId === streakId && g.date <= dateStr)
    .sort((a, b) => b.date.localeCompare(a.date));

  let count = 0;
  for (const instance of streakInstances) {
    if (instance.completed) {
      count++;
    } else {
      if (instance.date !== dateStr) {
        break;
      }
    }
  }
  return { streak, count };
};

export function GoalBoard() {
  const { 
    goals, 
    addGoal, 
    toggleGoal, 
    deleteGoal, 
    updateGoal, 
    customConfig, 
    streakGoals 
  } = useApp();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeMobileColumn, setActiveMobileColumn] = useState<string | null>(null);
  const [boardLayout, setBoardLayout] = useState<"spacious" | "compact" | "focused">(() => {
    return (localStorage.getItem("hactiq_board_layout") as any) || "spacious";
  });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    localStorage.setItem("hactiq_board_layout", boardLayout);
  }, [boardLayout]);

  useEffect(() => {
    if (customConfig.boardStages.length > 0 && !activeMobileColumn) {
      setActiveMobileColumn(customConfig.boardStages[0].id);
    }
  }, [customConfig.boardStages, activeMobileColumn]);

  // Confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDesc, setConfirmDesc] = useState("");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const dateStr = format(selectedDate, "yyyy-MM-dd");
  
  const dayGoals = useMemo(() => {
    return goals.filter(g => g.date === dateStr);
  }, [goals, dateStr]);

  const handleDeleteRequest = (goalId: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;
    setConfirmTitle("Delete Goal");
    setConfirmDesc(`Are you sure you want to delete the goal "${goal.title}" permanently? This action cannot be undone.`);
    setConfirmAction(() => () => {
      deleteGoal(goalId);
      toast.success("Goal deleted");
    });
    setConfirmOpen(true);
  };

  const moveGoal = (id: string, newStatus: string) => {
    const lastStageId = sortedStages[sortedStages.length - 1]?.id;
    const isCompleted = newStatus === "done" || newStatus === lastStageId;
    updateGoal(id, { status: newStatus, completed: isCompleted });
    const targetStageName = customConfig.boardStages.find(s => s.id === newStatus)?.name || newStatus;
    toast.success(`Goal moved to '${targetStageName}'`);
  };

  const handleAddNew = (status: string) => {
    const lastStageId = sortedStages[sortedStages.length - 1]?.id;
    addGoal({
      title: "New Goal",
      category: customConfig.categories[0]?.id || "work",
      priority: customConfig.priorities[1]?.id || "medium",
      notes: "",
      completed: status === lastStageId || status === "done",
      date: dateStr,
      status
    });
  };

  const handleQuickAdd = (title: string, status: string) => {
    const lastStageId = sortedStages[sortedStages.length - 1]?.id;
    addGoal({
      title,
      category: customConfig.categories[0]?.id || "work",
      priority: customConfig.priorities[1]?.id || "medium",
      notes: "",
      completed: status === lastStageId || status === "done",
      date: dateStr,
      status
    });
    toast.success(`Created goal in '${customConfig.boardStages.find(s => s.id === status)?.name || status}'`);
  };

  const handleArchive = (id: string) => {
    const goal = goals.find(g => g.id === id);
    if (goal) {
      updateGoal(id, { status: "archived" });
      toast.success(`'${goal.title}' archived`);
    }
  };

  const sortedStages = useMemo(() => {
    return [...customConfig.boardStages].sort((a, b) => a.order - b.order);
  }, [customConfig.boardStages]);

  // Setup dnd-kit sensors with pointer and keyboard configurations
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const collisionDetectionStrategy: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      return pointerCollisions;
    }
    const intersections = rectIntersection(args);
    if (intersections.length > 0) {
      return intersections;
    }
    return closestCorners(args);
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const goalId = active.id as string;
    const overId = over.id as string;

    const activeGoal = goals.find(g => g.id === goalId);
    if (!activeGoal) return;

    // Check data attached to droppable/sortable
    let targetStageId = (over.data?.current as any)?.stageId || "";

    if (!targetStageId) {
      const isStage = customConfig.boardStages.some(s => s.id === overId);
      if (isStage) {
        targetStageId = overId;
      } else {
        const overGoal = goals.find(g => g.id === overId);
        if (overGoal) {
          targetStageId = overGoal.status;
        }
      }
    }

    if (targetStageId && targetStageId !== activeGoal.status) {
      moveGoal(goalId, targetStageId);
    }
  };

  const handleDragCancel = () => {
    setActiveId(null);
  };

  const thirteenMonthsAgo = useMemo(() => {
    const d = subMonths(new Date(), 13);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const isAtMinDay = selectedDate <= thirteenMonthsAgo;

  // Date Navigation handlers
  const handlePrevDay = () => {
    const prev = new Date(selectedDate);
    prev.setDate(prev.getDate() - 1);
    if (prev < thirteenMonthsAgo) {
      toast.info("Data is only retained and visible for the last 13 months.");
      return;
    }
    setSelectedDate(prev);
  };

  const handleNextDay = () => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + 1);
    setSelectedDate(next);
  };

  const handleGoToToday = () => {
    setSelectedDate(new Date());
  };

  // Mouse wheel horizontal navigation support
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0 && (e.ctrlKey || e.shiftKey)) {
        e.preventDefault();
        el.scrollBy({
          left: e.deltaY * 2.5,
          behavior: "auto"
        });
      }
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", handleWheel);
    };
  }, []);

  const activeGoal = activeId ? goals.find(g => g.id === activeId) : null;

  return (
    <Layout title="Kanban Board">
      <div className="p-4 sm:p-6 w-full max-w-full lg:px-8 xl:max-w-[1600px] mx-auto h-[calc(100vh-4rem)] flex flex-col">
        {/* Header and Integrated Date Selector */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-5 shrink-0">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">Kanban Board</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Spacious board dashboard matching Hactiq aesthetic.</p>
          </div>
          
          {/* Enhanced date navigation control */}
          <div className="flex items-center gap-2">
            <div className="flex items-center border border-border/80 rounded-xl overflow-hidden bg-card shadow-xs">
              <button 
                onClick={handlePrevDay}
                disabled={isAtMinDay}
                className={cn(
                  "p-2.5 text-muted-foreground transition border-r border-border/80",
                  isAtMinDay ? "opacity-30 cursor-not-allowed" : "hover:text-foreground hover:bg-muted cursor-pointer"
                )}
                title={isAtMinDay ? "13-month data retention limit reached" : "Previous Day"}
              >
                <ChevronLeft size={16} />
              </button>
              
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    className="flex items-center gap-2.5 px-4.5 py-2.5 text-sm font-bold text-foreground/90 hover:text-foreground hover:bg-muted transition cursor-pointer bg-transparent"
                  >
                    <CalendarIcon className="size-4 text-muted-foreground" />
                    <span className="hidden sm:inline">{format(selectedDate, "eeee, MMM d, yyyy")}</span>
                    <span className="inline sm:hidden">{format(selectedDate, "MMM d, yyyy")}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    fromDate={thirteenMonthsAgo}
                    onSelect={(date) => date && setSelectedDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <button 
                onClick={handleNextDay}
                className="p-2.5 text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer border-l border-border/80"
                title="Next Day"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button 
              onClick={handleGoToToday}
              className="px-3.5 py-2.5 bg-secondary text-secondary-foreground text-sm font-bold rounded-xl border border-border/80 hover:bg-secondary/80 hover:text-foreground transition active:scale-95 cursor-pointer shadow-xs mr-2"
            >
              Today
            </button>

            {/* Board Layout Mode Selector */}
            <div className="hidden md:flex items-center border border-border/80 rounded-xl overflow-hidden bg-card shadow-xs">
              <button
                onClick={() => setBoardLayout("spacious")}
                className={cn(
                  "px-3 py-2.5 text-xs font-bold transition cursor-pointer border-r border-border/80",
                  boardLayout === "spacious" ? "bg-secondary text-foreground font-extrabold" : "text-muted-foreground hover:text-foreground"
                )}
                title="Spacious Layout"
              >
                Spacious
              </button>
              <button
                onClick={() => setBoardLayout("compact")}
                className={cn(
                  "px-3 py-2.5 text-xs font-bold transition cursor-pointer border-r border-border/80",
                  boardLayout === "compact" ? "bg-secondary text-foreground font-extrabold" : "text-muted-foreground hover:text-foreground"
                )}
                title="Compact Layout"
              >
                Compact
              </button>
              <button
                onClick={() => setBoardLayout("focused")}
                className={cn(
                  "px-3 py-2.5 text-xs font-bold transition cursor-pointer",
                  boardLayout === "focused" ? "bg-secondary text-foreground font-extrabold" : "text-muted-foreground hover:text-foreground"
                )}
                title="Focused Layout"
              >
                Focused
              </button>
            </div>
          </div>
        </div>

        {/* Board workspace area */}
        {isMobile ? (
          <>
            {/* Mobile Tab Switcher */}
            <div className="flex bg-muted/40 p-1.5 rounded-2xl border border-border/60 mb-5 w-full shrink-0 shadow-xs backdrop-blur-xs select-none">
              {sortedStages.map(stage => {
                const count = dayGoals.filter(g => g.status === stage.id).length;
                const isActive = activeMobileColumn === stage.id;
                return (
                  <button
                    key={stage.id}
                    onClick={() => setActiveMobileColumn(stage.id)}
                    className={cn(
                      "flex-1 py-2.5 text-[11px] font-bold rounded-xl transition-all cursor-pointer text-center relative border border-transparent",
                      isActive 
                        ? "bg-card text-foreground shadow-sm border-border/40 font-black" 
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="truncate">{stage.name}</span>
                      <span className={cn(
                        "text-[9px] px-2 py-0.5 rounded-full font-extrabold",
                        isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      )}>
                        {count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div 
              ref={scrollContainerRef}
              className="flex-1 flex gap-5 pb-4 pt-2 -mx-4 px-4 sm:-mx-6 sm:px-6 select-none overflow-x-hidden"
            >
              {sortedStages.map((stage, idx) => {
                const columnGoals = dayGoals.filter(g => g.status === stage.id);
                const isMobileVisible = activeMobileColumn === stage.id;
                return (
                  <div 
                    key={stage.id} 
                    className={cn(
                      "snap-center shrink-0 transition-all duration-300 h-full w-full",
                      isMobileVisible ? "block" : "hidden"
                    )}
                  >
                    <BoardColumn 
                      title={stage.name} 
                      goals={columnGoals} 
                      status={stage.id}
                      layoutMode="focused"
                      isMobile={true}
                      onMove={(id, dir) => {
                        const nextIdx = idx + (dir === "next" ? 1 : -1);
                        if (nextIdx >= 0 && nextIdx < sortedStages.length) {
                          moveGoal(id, sortedStages[nextIdx].id);
                        }
                      }}
                      canMoveLeft={idx > 0}
                      canMoveRight={idx < sortedStages.length - 1}
                      onEdit={setEditingGoal}
                      onDelete={handleDeleteRequest}
                      onArchive={handleArchive}
                      onMoveToStage={moveGoal}
                      onToggle={toggleGoal}
                      onAdd={() => handleAddNew(stage.id)}
                      onQuickAdd={handleQuickAdd}
                      customConfig={customConfig}
                      streakGoals={streakGoals}
                      allGoals={goals}
                      dateStr={dateStr}
                    />
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <DndContext 
            sensors={sensors}
            collisionDetection={collisionDetectionStrategy} 
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            {/* Mobile Tab Switcher */}
            <div className={cn(
              "bg-muted/40 p-1.5 rounded-2xl border border-border/60 mb-5 w-full shrink-0 shadow-xs backdrop-blur-xs select-none",
              boardLayout === "focused" ? "flex" : "flex md:hidden"
            )}>
              {sortedStages.map(stage => {
                const count = dayGoals.filter(g => {
                  if (g.status === stage.id) return true;
                  if ((stage.id === "done" || stage.id === sortedStages[sortedStages.length - 1]?.id) && g.completed && !customConfig.boardStages.some(s => s.id === g.status)) return true;
                  if (stage.id === sortedStages[0]?.id && !g.completed && (!g.status || !customConfig.boardStages.some(s => s.id === g.status))) return true;
                  return false;
                }).length;
                const isActive = activeMobileColumn === stage.id;
                return (
                  <button
                    key={stage.id}
                    onClick={() => setActiveMobileColumn(stage.id)}
                    className={cn(
                      "flex-1 py-2.5 text-[11px] font-bold rounded-xl transition-all cursor-pointer text-center relative border border-transparent",
                      isActive 
                        ? "bg-card text-foreground shadow-sm border-border/40 font-black" 
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="truncate">{stage.name}</span>
                      <span className={cn(
                        "text-[9px] px-2 py-0.5 rounded-full font-extrabold",
                        isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      )}>
                        {count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div 
              ref={scrollContainerRef}
              className={cn(
                "flex-1 flex gap-5 pb-4 pt-2 -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 select-none",
                boardLayout === "spacious" ? "overflow-x-auto md:snap-x md:snap-mandatory scroll-smooth" : "overflow-x-hidden"
              )}
            >
              {sortedStages.map((stage, idx) => {
                const columnGoals = dayGoals.filter(g => {
                  if (g.status === stage.id) return true;
                  if ((stage.id === "done" || stage.id === sortedStages[sortedStages.length - 1]?.id) && g.completed && !customConfig.boardStages.some(s => s.id === g.status)) return true;
                  if (stage.id === sortedStages[0]?.id && !g.completed && (!g.status || !customConfig.boardStages.some(s => s.id === g.status))) return true;
                  return false;
                });
                const isMobileVisible = activeMobileColumn === stage.id;
                return (
                  <div 
                    key={stage.id} 
                    className={cn(
                      "snap-center shrink-0 transition-all duration-300 h-full",
                      boardLayout === "spacious" && "w-[85vw] sm:w-[calc(50vw-2.5rem)] md:w-auto md:flex-1 min-w-[270px] xl:min-w-[300px]",
                      boardLayout === "compact" && "w-[85vw] sm:w-[calc(50vw-2.5rem)] md:w-auto md:flex-1 min-w-[180px]",
                      boardLayout === "focused" && "w-full",
                      boardLayout === "focused"
                        ? (isMobileVisible ? "block" : "hidden")
                        : (isMobileVisible ? "block md:block" : "hidden md:block")
                    )}
                  >
                    <BoardColumn 
                      title={stage.name} 
                      goals={columnGoals} 
                      status={stage.id}
                      layoutMode={boardLayout}
                      isMobile={false}
                      onMove={(id, dir) => {
                        const nextIdx = idx + (dir === "next" ? 1 : -1);
                        if (nextIdx >= 0 && nextIdx < sortedStages.length) {
                          moveGoal(id, sortedStages[nextIdx].id);
                        }
                      }}
                      canMoveLeft={idx > 0}
                      canMoveRight={idx < sortedStages.length - 1}
                      onEdit={setEditingGoal}
                      onDelete={handleDeleteRequest}
                      onArchive={handleArchive}
                      onMoveToStage={moveGoal}
                      onToggle={toggleGoal}
                      onAdd={() => handleAddNew(stage.id)}
                      onQuickAdd={handleQuickAdd}
                      customConfig={customConfig}
                      streakGoals={streakGoals}
                      allGoals={goals}
                      dateStr={dateStr}
                    />
                  </div>
                );
              })}
            </div>

            {/* drag-and-drop preview overlay */}
            <DragOverlay adjustScale={false}>
              {activeGoal ? (
                <div className={cn(
                  "pointer-events-none",
                  boardLayout === "compact" ? "w-[220px]" : "w-[280px] sm:w-[320px] lg:w-[280px] xl:w-[300px]"
                )}>
                  <GoalCardInner
                    goal={activeGoal}
                    customConfig={customConfig}
                    isOverlay={true}
                    layoutMode={boardLayout}
                    isMobile={false}
                    streakGoals={streakGoals}
                    goals={goals}
                    dateStr={dateStr}
                  />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      <EditGoalDialog 
        goal={editingGoal} 
        open={!!editingGoal} 
        onOpenChange={(open) => !open && setEditingGoal(null)} 
      />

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

function BoardColumn({ 
  title, 
  goals, 
  status, 
  layoutMode = "spacious",
  isMobile = false,
  onMove, 
  onEdit, 
  onDelete, 
  onArchive,
  onMoveToStage,
  onToggle, 
  onAdd, 
  onQuickAdd,
  customConfig, 
  canMoveLeft, 
  canMoveRight,
  streakGoals,
  allGoals,
  dateStr
}: { 
  title: string; 
  goals: Goal[]; 
  status: string;
  layoutMode?: "spacious" | "compact" | "focused";
  isMobile?: boolean;
  onMove: (id: string, direction: "prev" | "next") => void;
  onEdit: (g: Goal) => void;
  onDelete: (id: string) => void;
  onArchive: (id: string) => void;
  onMoveToStage: (id: string, stageId: string) => void;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onQuickAdd: (title: string, status: string) => void;
  customConfig: any;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  streakGoals: any[];
  allGoals: Goal[];
  dateStr: string;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: {
      type: "column",
      stageId: status
    }
  });

  const [isQuickCreating, setIsQuickCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const goalIds = useMemo(() => goals.map(g => g.id), [goals]);

  useEffect(() => {
    if (isQuickCreating && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isQuickCreating]);

  const handleQuickSubmit = () => {
    if (!newTitle.trim()) {
      setIsQuickCreating(false);
      return;
    }
    onQuickAdd(newTitle.trim(), status);
    setNewTitle("");
    setIsQuickCreating(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleQuickSubmit();
    } else if (e.key === "Escape") {
      setIsQuickCreating(false);
      setNewTitle("");
    }
  };

  const dotColor = 
    status.toLowerCase().includes("todo") || status.toLowerCase().includes("backlog")
      ? "bg-slate-400"
      : status.toLowerCase().includes("progress") || status.toLowerCase().includes("doing")
        ? "bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.6)]"
        : status.toLowerCase().includes("done") || status.toLowerCase().includes("completed")
          ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse"
          : "bg-primary";

  return (
    <div 
      ref={setNodeRef} 
      className={cn(
        "flex flex-col bg-card/30 backdrop-blur-md rounded-2xl border h-full overflow-hidden transition-all duration-200",
        isOver 
          ? "border-primary ring-2 ring-primary/20 shadow-lg bg-primary/5" 
          : "border-border/60 hover:border-border/80 shadow-xs"
      )}
    >
      {/* Column Header */}
      <div className="px-4.5 py-4 border-b border-border/40 bg-card/40 flex justify-between items-center shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <span className={cn("w-2 h-2 rounded-full", dotColor)} />
          <h3 className="font-bold text-sm tracking-tight text-foreground/95">{title}</h3>
          <span className="text-[10px] bg-muted/80 text-muted-foreground px-2 py-0.5 rounded-full font-bold">
            {goals.length}
          </span>
        </div>
        <button 
          onClick={() => setIsQuickCreating(true)}
          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/80 rounded-lg transition-colors cursor-pointer size-7 flex items-center justify-center border border-transparent hover:border-border/30"
          title="Quick Add Goal"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Column Scrollable Content */}
      <div className="p-3 flex-1 overflow-y-auto space-y-3 flex flex-col justify-start min-h-[180px]">
        {goals.length === 0 && !isQuickCreating ? (
          /* Custom styled Empty State */
          <div className={cn(
            "flex-1 flex flex-col items-center justify-center border border-dashed rounded-xl p-6 text-center select-none my-2 min-h-[160px] transition-colors",
            isOver ? "border-primary bg-primary/10" : "border-border/60 bg-card/10"
          )}>
            <div className="size-9 rounded-full bg-muted flex items-center justify-center text-muted-foreground/80 mb-3 border border-border/20">
              <Plus size={16} />
            </div>
            <h4 className="text-xs font-semibold text-foreground/80 mb-1">
              {isOver ? "Drop goal here" : "No goals yet"}
            </h4>
            <p className="text-[10px] text-muted-foreground mb-4 max-w-[170px] leading-normal">
              {isOver ? `Move to ${title}` : "Add a goal to this column to start tracking your progress."}
            </p>
            <button 
              onClick={() => setIsQuickCreating(true)}
              className="text-[11px] font-bold px-3 py-1.5 bg-foreground text-background rounded-lg hover:opacity-90 active:scale-95 transition-all cursor-pointer"
            >
              Create Goal
            </button>
          </div>
        ) : (
          isMobile ? (
            <div className="space-y-3 flex-1">
              {goals.map(goal => (
                <GoalCardInner
                  key={goal.id}
                  goal={goal}
                  onToggle={onToggle}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onArchive={onArchive}
                  onMoveToStage={onMoveToStage}
                  customConfig={customConfig}
                  layoutMode="focused"
                  isMobile={true}
                  streakGoals={streakGoals}
                  goals={allGoals}
                  dateStr={dateStr}
                />
              ))}
            </div>
          ) : (
            <SortableContext items={goalIds} strategy={verticalListSortingStrategy}>
              <div className="space-y-3 flex-1 min-h-[60px]">
                {goals.map(goal => (
                  <SortableGoalCard
                    key={goal.id}
                    goal={goal}
                    stageId={status}
                    onToggle={onToggle}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onArchive={onArchive}
                    onMoveToStage={onMoveToStage}
                    customConfig={customConfig}
                    layoutMode={layoutMode}
                    streakGoals={streakGoals}
                    goals={allGoals}
                    dateStr={dateStr}
                  />
                ))}
              </div>
            </SortableContext>
          )
        )}

        {/* Inline Quick Create card */}
        {isQuickCreating && (
          <div className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs flex flex-col gap-2 animate-fadeIn">
            <textarea
              ref={inputRef}
              rows={2}
              placeholder="What do you want to achieve?"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full bg-transparent text-sm resize-none outline-none text-foreground border-0 p-0 focus:ring-0 leading-normal"
            />
            <div className="flex items-center justify-end gap-1.5 mt-1 border-t border-border/20 pt-2">
              <button 
                onClick={() => { setIsQuickCreating(false); setNewTitle(""); }}
                className="px-2.5 py-1 text-[11px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg transition cursor-pointer"
              >
                Cancel
              </button>
              <button 
                onClick={handleQuickSubmit}
                className="px-3 py-1 bg-foreground text-background text-[11px] font-bold rounded-lg hover:opacity-90 active:scale-95 transition cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        )}

        {/* Footer Add button */}
        {!isQuickCreating && goals.length > 0 && (
          <button 
            onClick={() => setIsQuickCreating(true)}
            className="w-full py-2 border border-dashed border-border/85 hover:border-foreground/30 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition duration-200 flex items-center justify-center gap-1.5 cursor-pointer mt-1"
          >
            <Plus size={14} /> Add Goal
          </button>
        )}
      </div>
    </div>
  );
}

function SortableGoalCard({ 
  goal, 
  stageId,
  onToggle, 
  onEdit, 
  onDelete, 
  onArchive,
  onMoveToStage, 
  customConfig,
  layoutMode = "spacious",
  streakGoals,
  goals,
  dateStr
}: { 
  goal: Goal;
  stageId?: string;
  onToggle: (id: string) => void;
  onEdit: (g: Goal) => void;
  onDelete: (id: string) => void;
  onArchive: (id: string) => void;
  onMoveToStage: (id: string, stageId: string) => void;
  customConfig: any;
  layoutMode?: "spacious" | "compact" | "focused";
  streakGoals: any[];
  goals: Goal[];
  dateStr: string;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: goal.id,
    data: {
      type: "goal",
      goal,
      stageId: stageId || goal.status
    }
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      {...attributes}
      {...listeners}
      className="touch-none cursor-grab active:cursor-grabbing w-full"
    >
      <GoalCardInner
        goal={goal}
        layoutMode={layoutMode}
        customConfig={customConfig}
        isDragging={isDragging}
        onToggle={onToggle}
        onEdit={onEdit}
        onDelete={onDelete}
        onArchive={onArchive}
        onMoveToStage={onMoveToStage}
        streakGoals={streakGoals}
        goals={goals}
        dateStr={dateStr}
      />
    </div>
  );
}

function GoalCardInner({
  goal,
  customConfig,
  isDragging = false,
  isOverlay = false,
  layoutMode = "spacious",
  isMobile = false,
  onToggle,
  onEdit,
  onDelete,
  onArchive,
  onMoveToStage,
  streakGoals,
  goals,
  dateStr
}: {
  goal: Goal;
  customConfig: any;
  isDragging?: boolean;
  isOverlay?: boolean;
  layoutMode?: "spacious" | "compact" | "focused";
  isMobile?: boolean;
  onToggle?: (id: string) => void;
  onEdit?: (g: Goal) => void;
  onDelete?: (id: string) => void;
  onArchive?: (id: string) => void;
  onMoveToStage?: (id: string, stageId: string) => void;
  streakGoals: any[];
  goals: Goal[];
  dateStr: string;
}) {
  const progress = getChecklistProgress(goal.notes);
  const streakInfo = getStreakInfoForCard(goal.streakId, streakGoals, goals, dateStr);
  const formattedDate = format(new Date(goal.date + "T00:00:00"), "MMM d");
  const otherStages = customConfig.boardStages.filter((s: any) => s.id !== goal.status);

  const currentStageIdx = customConfig.boardStages.findIndex((s: any) => s.id === goal.status);
  const prevStage = currentStageIdx > 0 ? customConfig.boardStages[currentStageIdx - 1] : null;
  const nextStage = currentStageIdx < customConfig.boardStages.length - 1 ? customConfig.boardStages[currentStageIdx + 1] : null;

  // Priority accent borders
  const priorityBorder = 
    goal.priority === "high" 
      ? "border-l-3 border-l-rose-500/80 dark:border-l-rose-500" 
      : goal.priority === "medium" 
        ? "border-l-3 border-l-indigo-500/80 dark:border-l-indigo-500" 
        : "border-l-3 border-l-slate-400/85 dark:border-l-slate-500";

  const isCompact = layoutMode === "compact";

  return (
    <div 
      className={cn(
        "bg-card/70 text-foreground border shadow-sm transition-all duration-300 flex flex-col group/card select-none text-left w-full hover:-translate-y-1 hover:bg-card relative overflow-hidden backdrop-blur-xs",
        isCompact ? "p-3 gap-2 rounded-xl" : "p-4 gap-3 rounded-2xl",
        priorityBorder,
        isDragging ? "opacity-30 border-dashed border-muted-foreground/30 bg-muted/20" : "border-border/60 hover:border-primary/25 dark:hover:border-primary/20 hover:shadow-[0_8px_30px_rgba(99,102,241,0.06)]",
        isOverlay && "shadow-2xl border-primary/30 scale-[1.03] cursor-grabbing rotate-1.5 bg-card/95"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          {onToggle && (
            <button 
              onClick={(e) => { e.stopPropagation(); onToggle(goal.id); }}
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                "mt-0.5 shrink-0 rounded-full transition-transform duration-200 active:scale-95 cursor-pointer",
                goal.completed ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {goal.completed ? (
                <CheckCircle className={cn("fill-foreground text-background stroke-[2.5]", isCompact ? "size-3.5" : "size-4.5")} />
              ) : (
                <Circle className={cn("stroke-[1.75]", isCompact ? "size-3.5" : "size-4.5")} />
              )}
            </button>
          )}
          <h4 className={cn(
            "tracking-tight leading-snug break-words pr-2 text-foreground/90 group-hover/card:text-foreground", 
            isCompact ? "text-xs font-bold" : "text-sm font-semibold",
            goal.completed && "line-through opacity-45 font-normal"
          )}>
            {goal.title}
          </h4>
        </div>

        {/* Dropdown Actions */}
        {!isOverlay && (
          <div className="shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button 
                  onPointerDown={(e) => e.stopPropagation()}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover/card:opacity-100 focus:opacity-100 transition-opacity cursor-pointer size-7 flex items-center justify-center border border-transparent focus:border-border"
                >
                  <MoreHorizontal className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(goal)}>
                    <Edit2 className="mr-2 size-3.5" /> Edit
                  </DropdownMenuItem>
                )}
                {onMoveToStage && otherStages.length > 0 && (
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Repeat className="mr-2 size-3.5" /> Move column
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-40">
                      {otherStages.map((stage: any) => (
                        <DropdownMenuItem key={stage.id} onClick={() => onMoveToStage(goal.id, stage.id)}>
                          {stage.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                )}
                {onArchive && (
                  <DropdownMenuItem onClick={() => onArchive(goal.id)}>
                    <Archive className="mr-2 size-3.5 text-muted-foreground" /> Archive Goal
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                {onDelete && (
                  <DropdownMenuItem variant="destructive" onClick={() => onDelete(goal.id)}>
                    <Trash2 className="mr-2 size-3.5" /> Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Badges/Metadata Row */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <PriorityBadge priorityId={goal.priority} customConfig={customConfig} />
        
        <span className="text-[10px] text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
          {goal.category}
        </span>

        {streakInfo && (
          <span 
            className="text-[10px] px-2 py-0.5 rounded-full bg-accent/80 text-foreground font-bold uppercase flex items-center gap-1 border border-border/40"
            title={`Part of recurring streak: ${streakInfo.streak.title}`}
          >
            <Repeat className="size-2.5 stroke-[2.5]" /> 
            {streakInfo.count > 0 ? (
              <span className="flex items-center gap-0.5">
                <Flame className="size-2.5 text-amber-500 fill-amber-500/20" />
                {streakInfo.count}d
              </span>
            ) : (
              "Streak"
            )}
          </span>
        )}
      </div>

      {/* Notes preview or checklist progress */}
      {progress && (
        <div className="flex flex-col gap-1.5 mt-1">
          <div className="flex justify-between text-[10px] text-muted-foreground font-semibold">
            <span>Progress</span>
            <span>{progress.completed}/{progress.total} ({progress.percent}%)</span>
          </div>
          <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-500 rounded-full"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Card Footer: Due Date */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-1 pt-2 border-t border-border/40 font-semibold uppercase tracking-wider">
        <span className="flex items-center gap-1">
          <CalendarIcon className="size-3 text-muted-foreground/60" />
          {formattedDate}
        </span>
      </div>

      {/* Mobile Stage Quick Move Controls */}
      {isMobile && (onMoveToStage || onToggle) && (
        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-border/30 w-full">
          {prevStage ? (
            <button
              onClick={(e) => { e.stopPropagation(); onMoveToStage?.(goal.id, prevStage.id); }}
              className="flex items-center gap-1 text-[10px] font-extrabold text-muted-foreground hover:text-foreground bg-muted/60 hover:bg-muted/80 px-2.5 py-1.5 rounded-lg active:scale-95 transition cursor-pointer"
            >
              <ChevronLeft size={10} /> {prevStage.name}
            </button>
          ) : <div />}

          {nextStage ? (
            <button
              onClick={(e) => { e.stopPropagation(); onMoveToStage?.(goal.id, nextStage.id); }}
              className="flex items-center gap-1 text-[10px] font-extrabold text-primary bg-primary/10 hover:bg-primary/20 px-2.5 py-1.5 rounded-lg active:scale-95 transition cursor-pointer"
            >
              {nextStage.name} <ChevronRight size={10} />
            </button>
          ) : (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Completed
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Custom simple Archive icon to replace missing Lucide icons if any, but Archive is standard
import { Archive } from "lucide-react";