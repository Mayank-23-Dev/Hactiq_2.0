import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import {
  Plus, MoreHorizontal, Calendar, MessageSquare, Paperclip, ArrowLeft,
  Filter, UserPlus, Pencil, Trash2, X, Check, LayoutGrid, AlertCircle, ChevronUp, ChevronDown, Shuffle, Eye, Users
} from "lucide-react";
import { toast } from "sonner";
import { 
  DndContext, 
  DragEndEvent, 
  useDroppable, 
  PointerSensor, 
  useSensor, 
  useSensors,
  TouchSensor,
  closestCorners,
  pointerWithin,
  rectIntersection,
  CollisionDetection
} from "@dnd-kit/core";
import { useSortable, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useApp, Task, Priority, getLocalDateString } from "../store";
import { useAuth } from "../../contexts/AuthContext";
import { auth } from "@/lib/firebase";
import { TaskDetail } from "./TaskDetail";
import { Layout } from "./Layout";
import { ShareBoardDialog } from "./collab/ShareBoardDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/lib/supabase";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

function hexToRgb(hex: string): string {
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const num = parseInt(c, 16);
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

const PRIORITY_CONFIG: Record<Priority, { color: string; bg: string; label: string }> = {
  low: { color: "#10b981", bg: "#10b98118", label: "Low" },
  medium: { color: "#f59e0b", bg: "#f59e0b18", label: "Medium" },
  high: { color: "#ef4444", bg: "#ef444418", label: "High" },
};

const DRAG_TYPE = "TASK";
const COLUMN_DRAG_TYPE = "COLUMN";

function TaskCard({ 
  task, 
  onClick, 
  isMobile,
  canMoveLeft,
  canMoveRight,
  onMoveTask,
  onMovePositionUp,
  onMovePositionDown,
  onDropOnCard,
  labelColorsMap,
  labelNamesMap,
  boardColor
}: { 
  task: Task; 
  onClick: () => void;
  isMobile: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onMoveTask: (taskId: string, direction: "prev" | "next") => void;
  onMovePositionUp: () => void;
  onMovePositionDown: () => void;
  onDropOnCard: (draggedId: string) => void;
  labelColorsMap: Record<string, string>;
  labelNamesMap: Record<string, string>;
  boardColor: string;
}) {
  const { getAvatarColor } = useApp();
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({
    id: task.id,
    disabled: isMobile,
    data: {
      type: "task",
      task,
      columnId: task.columnId
    }
  });

  const pc = PRIORITY_CONFIG[task.priority] || PRIORITY_CONFIG.medium;
  const today = getLocalDateString();
  const isOverdue = task.dueDate && task.dueDate < today;

  // Calculate checklist progress
  const doneSubtasks = (task.subtasks || []).filter(s => s && s.done).length;
  const totalSubtasks = (task.subtasks || []).length;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : undefined,
    boxShadow: `0 4px 20px ${boardColor}08`
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`bg-card/40 dark:bg-zinc-900/40 border border-border/50 hover:border-muted-foreground/30 rounded-xl p-4.5 cursor-pointer hover:shadow-lg transition-all duration-300 group relative overflow-hidden backdrop-blur-xs select-none ${
        isDragging ? "opacity-30 scale-95" : "hover:-translate-y-0.5"
      }`}
    >
      {/* Ambient color gradient line on top of each card */}
      <div 
        style={{ backgroundColor: boardColor }} 
        className="absolute top-0 left-0 right-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" 
      />

      {/* Workspace-specific Labels */}
      {task.labels && task.labels.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-2.5">
          {task.labels.slice(0, 3).map(lId => {
            const name = labelNamesMap[lId] || lId;
            const color = labelColorsMap[lId] || "#6b7280";
            return (
              <span 
                key={lId} 
                className="px-2 py-0.5 rounded-full text-white font-semibold tracking-wide text-[9px]" 
                style={{ backgroundColor: color }}
              >
                {name}
              </span>
            );
          })}
        </div>
      )}

      <p className="text-sm font-bold text-foreground leading-snug mb-2 group-hover:text-primary transition-colors">{task.title}</p>

      {task.description && (
        <p className="text-xs text-muted-foreground mb-3 line-clamp-2 leading-relaxed">{task.description}</p>
      )}

      {/* Checklist Progress Bar */}
      {totalSubtasks > 0 && (
        <div className="space-y-1.5 mb-3.5">
          <div className="flex justify-between items-center text-[9px] text-muted-foreground font-bold uppercase tracking-wider">
            <span>Checklist</span>
            <span>{doneSubtasks}/{totalSubtasks}</span>
          </div>
          <div className="w-full bg-muted/40 h-1.5 rounded-full overflow-hidden">
            <div 
              style={{ width: `${Math.round((doneSubtasks / totalSubtasks) * 100)}%`, backgroundColor: boardColor }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>
        </div>
      )}

      {/* Priority & Due Date */}
      <div className="flex items-center gap-2 mb-3">
        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold" style={{ color: pc.color, backgroundColor: pc.bg }}>
          {pc.label}
        </span>
        {task.dueDate && (
          <span className={`flex items-center gap-1.5 text-[10px] font-medium ${isOverdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
            <Calendar size={11} className="shrink-0" /> {task.dueDate}
          </span>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-border/10 pt-3">
        {/* Assignees */}
        <div className="flex -space-x-1.5">
          {(task.assignees || []).slice(0, 3).map(a => (
            <div 
              key={a} 
              className="w-6 h-6 rounded-full border-2 border-card flex items-center justify-center text-white font-black" 
              style={{ backgroundColor: getAvatarColor(a), fontSize: 9 }}
            >
              {a}
            </div>
          ))}
          {task.assignees && task.assignees.length > 3 && (
            <div className="w-6 h-6 rounded-full border-2 border-card bg-muted flex items-center justify-center text-muted-foreground font-bold" style={{ fontSize: 9 }}>
              +{task.assignees.length - 3}
            </div>
          )}
        </div>
        
        {/* Action icons & Up/Down reordering controls */}
        <div className="flex items-center gap-2.5 text-muted-foreground">
          {task.comments > 0 && <span className="flex items-center gap-1 text-[11px] font-semibold"><MessageSquare size={11} /> {task.comments}</span>}
          {task.attachments > 0 && <span className="flex items-center gap-1 text-[11px] font-semibold"><Paperclip size={11} /> {task.attachments}</span>}
          
          <div className="flex items-center gap-1 pl-1 border-l border-border/30 select-none">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMovePositionUp();
              }}
              className="p-1 rounded hover:bg-muted hover:text-foreground transition cursor-pointer"
              title="Move Task Up"
            >
              <ChevronUp size={12} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMovePositionDown();
              }}
              className="p-1 rounded hover:bg-muted hover:text-foreground transition cursor-pointer"
              title="Move Task Down"
            >
              <ChevronDown size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Direction Buttons */}
      {isMobile && (
        <div className="flex justify-between items-center gap-2 mt-3.5 pt-3 border-t border-border/40 select-none">
          <button
            type="button"
            disabled={!canMoveLeft}
            onClick={(e) => {
              e.stopPropagation();
              onMoveTask(task.id, "prev");
            }}
            className="flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg bg-muted/70 border border-border text-foreground hover:bg-accent transition disabled:opacity-30 flex items-center justify-center gap-1 cursor-pointer"
          >
            ← Move Left
          </button>
          <button
            type="button"
            disabled={!canMoveRight}
            onClick={(e) => {
              e.stopPropagation();
              onMoveTask(task.id, "next");
            }}
            className="flex-1 py-1.5 px-2 text-[10px] font-bold rounded-lg bg-muted/70 border border-border text-foreground hover:bg-accent transition disabled:opacity-30 flex items-center justify-center gap-1 cursor-pointer"
          >
            Move Right →
          </button>
        </div>
      )}
    </div>
  );
}

function Column({
  columnId, title, tasks, boardId, index, isMobile, onAddTask, onEditTitle, onDelete, onShuffle, onTaskClick, onMoveColumn, canMoveLeft, canMoveRight, onMoveTask, onMoveCardUp, onMoveCardDown, onDropCardOnCard,
  boardColor
}: {
  columnId: string; title: string; tasks: Task[]; boardId: string; index: number; isMobile: boolean;
  onAddTask: () => void; onEditTitle: (t: string) => void; onDelete: () => void; onShuffle: () => void;
  onTaskClick: (t: Task) => void; onMoveColumn: (from: number, to: number) => void;
  canMoveLeft: boolean; canMoveRight: boolean;
  onMoveTask: (taskId: string, direction: "prev" | "next") => void;
  onMoveCardUp: (taskId: string) => void;
  onMoveCardDown: (taskId: string) => void;
  onDropCardOnCard: (draggedId: string, targetId: string) => void;
  boardColor: string;
}) {
  const { moveTask, tasks: allTasks, customConfig } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleVal, setTitleVal] = useState(title);
  const menuRef = useRef<HTMLDivElement>(null);

  const { setNodeRef, isOver } = useDroppable({
    id: columnId,
    data: {
      type: "column",
      columnId
    }
  });

  const taskIds = useMemo(() => tasks.map(t => t.id), [tasks]);

  // Close context menu on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const submitTitle = () => {
    if (titleVal.trim() && titleVal.trim() !== title) {
      onEditTitle(titleVal.trim());
    }
    setEditingTitle(false);
  };

  // Fetch and resolve workspace labels dynamically
  const boardLabels = useMemo(() => {
    return customConfig?.boardLabels?.[boardId] || [];
  }, [customConfig?.boardLabels, boardId]);

  const labelColorsMap = useMemo(() => {
    const map: Record<string, string> = {};
    boardLabels.forEach(l => {
      map[l.id] = l.color || "#6b7280";
    });
    return map;
  }, [boardLabels]);

  const labelNamesMap = useMemo(() => {
    const map: Record<string, string> = {};
    boardLabels.forEach(l => {
      map[l.id] = l.name;
    });
    return map;
  }, [boardLabels]);

  return (
    <div
      ref={setNodeRef}
      style={{
        borderColor: isOver ? `${boardColor}4d` : undefined,
        boxShadow: isOver ? `0 0 25px ${boardColor}14` : undefined
      }}
      className={`flex flex-col bg-card/25 dark:bg-zinc-950/20 border border-border/40 backdrop-blur-lg rounded-2xl w-full h-full transition-all duration-300 overflow-hidden ${
        isOver ? "border-primary/50 shadow-md" : "hover:border-border/70 shadow-xs"
      }`}
    >
      {/* Top accent line */}
      <div style={{ backgroundColor: boardColor }} className="h-1 w-full opacity-60" />

      {/* Column Header */}
      <div 
        className="flex items-center gap-2.5 px-4.5 py-4 border-b border-border/10 bg-card/15 shrink-0 select-none hover:bg-card/30 transition-colors"
      >
        {editingTitle ? (
          <input
            autoFocus
            value={titleVal}
            onChange={e => setTitleVal(e.target.value)}
            onBlur={submitTitle}
            onKeyDown={e => { 
              if (e.key === "Enter") submitTitle(); 
              if (e.key === "Escape") { setEditingTitle(false); setTitleVal(title); } 
            }}
            className="flex-1 text-sm font-extrabold bg-transparent border-b border-primary outline-none text-foreground py-0.5 cursor-text"
            onClick={e => e.stopPropagation()} // Stop edit clicks dragging columns
          />
        ) : (
          <h4 className="flex-1 text-sm font-black text-foreground truncate cursor-pointer hover:text-primary transition-colors" onClick={(e) => { e.stopPropagation(); setEditingTitle(true); }} title="Click to rename">{title}</h4>
        )}
        
        {/* Glowing task counter bubble */}
        <span 
          style={{ backgroundColor: `${boardColor}15`, color: boardColor, borderColor: `${boardColor}30` }}
          className="text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0"
        >
          {tasks.length}
        </span>
        
        <button 
          onClick={(e) => { e.stopPropagation(); onAddTask(); }} 
          className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted/60 rounded-md transition cursor-pointer"
          title="Add Card"
        >
          <Plus size={14} />
        </button>
        
        <div className="relative" ref={menuRef} onClick={e => e.stopPropagation()}>
          <button 
            onClick={() => setMenuOpen(!menuOpen)} 
            className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted/60 rounded-md transition cursor-pointer"
          >
            <MoreHorizontal size={14} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-40 bg-popover border border-border/60 rounded-xl shadow-lg z-50 py-1.5 animate-in fade-in-50 slide-in-from-top-1">
              <button 
                onClick={() => { setEditingTitle(true); setMenuOpen(false); }} 
                className="flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold hover:bg-accent transition text-foreground"
              >
                <Pencil size={12} /> Rename Column
              </button>
              <button 
                onClick={() => { onShuffle(); setMenuOpen(false); }} 
                className="flex items-center gap-2 w-full px-3 py-2 text-xs font-semibold hover:bg-accent transition text-foreground"
              >
                <Shuffle size={12} /> Shuffle Cards
              </button>
              <button 
                onClick={() => { onDelete(); setMenuOpen(false); }} 
                className="flex items-center gap-2 w-full px-3 py-2 text-xs font-bold text-destructive hover:bg-destructive/10 transition"
              >
                <Trash2 size={12} /> Delete Column
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tasks List */}
      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        <div 
          className="flex-1 p-3 min-h-[150px] space-y-3.5 overflow-y-auto max-h-[calc(100vh-250px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-colors duration-200"
        >
          {tasks.map((task) => (
            <TaskCard 
              key={task.id} 
              task={task} 
              onClick={() => onTaskClick(task)} 
              isMobile={isMobile}
              canMoveLeft={canMoveLeft}
              canMoveRight={canMoveRight}
              onMoveTask={onMoveTask}
              onMovePositionUp={() => onMoveCardUp(task.id)}
              onMovePositionDown={() => onMoveCardDown(task.id)}
              onDropOnCard={(draggedId) => onDropCardOnCard(draggedId, task.id)}
              labelColorsMap={labelColorsMap}
              labelNamesMap={labelNamesMap}
              boardColor={boardColor}
            />
          ))}
        </div>
      </SortableContext>

      {/* Add card button */}
      <button
        onClick={onAddTask}
        style={{ 
          "--board-color": boardColor, 
          "--board-color-hover-bg": `${boardColor}10` 
        } as React.CSSProperties}
        className="flex items-center justify-center gap-2 mx-3 mb-3 px-3 py-2.5 rounded-xl text-xs font-extrabold text-muted-foreground hover:bg-[var(--board-color-hover-bg)] hover:text-[var(--board-color)] transition-all duration-200 border border-dashed border-border/40 hover:border-[var(--board-color)]/30 cursor-pointer"
      >
        <Plus size={13} /> Add Card
      </button>
    </div>
  );
}

export function BoardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { 
    boards, 
    columns: appColumns, 
    tasks: appTasks, 
    createTask,
    moveTask, 
    addColumn, 
    updateColumn, 
    deleteColumn,
    updateBoard,
    isAuthenticated,
    isLoadingData,
    boardMembers,
    fetchBoardMembers,
    getBoardRole,
    userProfile,
    friendDashboardData,
    viewingFriendDashboard,
    isFriendView,
    isLoadingFriendDashboard,
    fetchFriendBoardDetails
  } = useApp();
  const { uid } = useAuth();

  const [directFriendBoard, setDirectFriendBoard] = useState<{ board: Board; columns: Column[]; tasks: Task[] } | null>(null);
  const [isLoadingDirectBoard, setIsLoadingDirectBoard] = useState(false);

  const board = boards.find(b => b.id === id) 
    || friendDashboardData?.boards.find(b => b.id === id)
    || directFriendBoard?.board;

  const isFriendBoard = Boolean(
    isFriendView || 
    friendDashboardData?.boards.some(b => b.id === id) || 
    (board && board.userId && board.userId !== uid)
  );

  const columns = useMemo(() => {
    const raw = [
      ...appColumns, 
      ...(friendDashboardData?.columns || []), 
      ...(directFriendBoard?.columns || [])
    ].filter(Boolean);
    return Array.from(new Map(raw.map(c => [c.id, c])).values());
  }, [appColumns, friendDashboardData, directFriendBoard]);

  const tasks = useMemo(() => {
    const raw = [
      ...appTasks, 
      ...(friendDashboardData?.tasks || []), 
      ...(directFriendBoard?.tasks || [])
    ].filter(Boolean);
    return Array.from(new Map(raw.map(t => [t.id, t])).values());
  }, [appTasks, friendDashboardData, directFriendBoard]);

  // Dynamically fetch board details, columns, and tasks if missing from memory
  useEffect(() => {
    if (!id) return;
    const existingBoard = boards.find(b => b.id === id) || friendDashboardData?.boards.find(b => b.id === id);
    const existingCols = columns.filter(c => c && (c.boardId === id || (c as any).board_id === id));
    
    if ((!existingBoard || existingCols.length === 0) && fetchFriendBoardDetails) {
      setIsLoadingDirectBoard(true);
      fetchFriendBoardDetails(id)
        .then(res => {
          if (res) {
            setDirectFriendBoard(res);
          }
        })
        .finally(() => {
          setIsLoadingDirectBoard(false);
        });
    }
  }, [id, fetchFriendBoardDetails]);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [addingInColumn, setAddingInColumn] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [showShareDialog, setShowShareDialog] = useState(false);

  const boardRole = isFriendBoard ? "viewer" : (board ? getBoardRole(board.id) : "editor");
  const isViewer = boardRole === "viewer" || isFriendBoard;
  const members = board ? (boardMembers[board.id] || []) : [];

  const isOwner = !board?.userId || board.userId === uid;
  const ownerName = isOwner ? (userProfile?.name || "You") : (board?.ownerName || "Board Owner");
  const ownerAvatar = isOwner 
    ? (userProfile?.avatar || (userProfile?.name ? userProfile.name.slice(0, 2).toUpperCase() : "ME")) 
    : (board?.ownerAvatar || (board?.ownerName ? board.ownerName.slice(0, 2).toUpperCase() : "OW"));

  useEffect(() => {
    if (board?.id) {
      fetchBoardMembers(board.id);
    }
  }, [board?.id, fetchBoardMembers]);

  // Edit Board Dialog State
  const [showEditBoard, setShowEditBoard] = useState(false);
  const [editBoardName, setEditBoardName] = useState("");
  const [editBoardDesc, setEditBoardDesc] = useState("");
  const [editBoardColor, setEditBoardColor] = useState("#6366f1");

  // Sync editing state when board changes
  useEffect(() => {
    if (board) {
      setEditBoardName(board.name);
      setEditBoardDesc(board.description || "");
      setEditBoardColor(board.color || "#6366f1");
    }
  }, [board]);

  const handleUpdateBoard = () => {
    if (!board || !editBoardName.trim()) return;
    updateBoard(board.id, {
      name: editBoardName.trim(),
      description: editBoardDesc.trim(),
      color: editBoardColor,
    });
    toast.success("Board details updated");
    setShowEditBoard(false);
  };

  const [columnOrders, setColumnOrders] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem("hactiq_column_order");
    return saved ? JSON.parse(saved) : {};
  });

  const [taskOrders, setTaskOrders] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem("hactiq_task_order");
    return saved ? JSON.parse(saved) : {};
  });

  // Sensors configuration for dnd-kit
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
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

  const handleDragEnd = (event: DragEndEvent) => {
    if (isViewer) {
      toast.info("Viewer mode: read-only access");
      return;
    }
    const { active, over } = event;
    if (!over) return;

    const taskId = active.id as string;
    const overId = over.id as string;

    // Check if over.data has columnId or overId is a column
    let targetColumnId = (over.data?.current as any)?.columnId || overId;
    const targetColumn = columns.find(c => c.id === targetColumnId);

    // If overId is a task, find its column
    const targetTask = tasks.find(t => t.id === overId);
    if (targetTask) {
      targetColumnId = targetTask.columnId;
    }

    const draggedTask = tasks.find(t => t.id === taskId);
    if (draggedTask) {
      if (draggedTask.columnId !== targetColumnId) {
        moveTask(taskId, targetColumnId);
        const toCol = columns.find(c => c.id === targetColumnId);
        toast.success(`Task moved to ${toCol?.title || "new stage"}`);
      } else if (targetTask && taskId !== overId) {
        // Reorder tasks inside the same column
        const columnId = targetColumnId;
        const colTasks = tasks.filter(t => t.columnId === columnId);
        const order = [...(taskOrders[columnId] || colTasks.map(t => t.id))];

        const filteredOrder = order.filter(id => id !== taskId);
        const targetIdx = filteredOrder.indexOf(overId);
        if (targetIdx !== -1) {
          filteredOrder.splice(targetIdx, 0, taskId);
        } else {
          filteredOrder.push(taskId);
        }

        const updated = { ...taskOrders, [columnId]: filteredOrder };
        setTaskOrders(updated);
        localStorage.setItem("hactiq_task_order", JSON.stringify(updated));
        toast.success("Card order updated");
      }
    }
  };
  
  // Sort columns according to custom orders mapping
  const boardColumns = useMemo(() => {
    const rawCols = columns.filter(c => c && (c.boardId === id || (c as any).board_id === id));
    const order = columnOrders[id || ""] || [];
    return [...rawCols].sort((a, b) => {
      const idxA = order.indexOf(a.id);
      const idxB = order.indexOf(b.id);
      if (idxA === -1 && idxB === -1) return 0;
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });
  }, [columns, id, columnOrders]);

  const [isMobile, setIsMobile] = useState(false);

  // Monitor device resizing
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Auto-initialize default columns if a board becomes empty of columns (only for board owner/editor, never for viewers or friend view)
  useEffect(() => {
    if (!isViewer && !isFriendBoard && !isLoadingData && !isLoadingFriendDashboard && !isLoadingDirectBoard && board && boardColumns.length === 0) {
      const col1Id = `c${Date.now()}1`;
      const col2Id = `c${Date.now()}2`;
      const col3Id = `c${Date.now()}3`;
      
      const userId = auth.currentUser?.uid;
      if (userId && isAuthenticated) {
        supabase.from("columns").insert([
          { id: col1Id, board_id: board.id, title: "To Do" },
          { id: col2Id, board_id: board.id, title: "In Progress" },
          { id: col3Id, board_id: board.id, title: "Done" }
        ]).then(({ error }) => {
          if (error) {
            console.error("Error creating default columns in Supabase:", error);
          } else {
            // Force reload by pushing local mock state
            window.location.reload();
          }
        });
      } else {
        // Guest mode fallback
        addColumn(board.id, "To Do");
        addColumn(board.id, "In Progress");
        addColumn(board.id, "Done");
      }
    }
  }, [board, boardColumns.length, isLoadingData, isLoadingFriendDashboard, isLoadingDirectBoard, isAuthenticated, isViewer, isFriendBoard]);

  if (isLoadingData || isLoadingFriendDashboard || isLoadingDirectBoard) {
    return (
      <Layout title="Loading Board...">
        <div className="flex flex-col items-center justify-center h-full gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
          <p className="text-xs text-muted-foreground font-medium">Loading workspace...</p>
        </div>
      </Layout>
    );
  }

  if (!board) {
    return (
      <Layout title="Board not found">
        <div className="flex flex-col items-center justify-center h-[calc(100vh-10rem)] gap-4 p-6 text-center">
          <AlertCircle className="w-12 h-12 text-destructive" />
          <h2 className="text-xl font-bold">This workspace board does not exist.</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            It might have been deleted, or you might not have access permissions.
          </p>
          <Button onClick={() => navigate("/boards")} className="cursor-pointer font-bold mt-2">
            Back to Workspaces
          </Button>
        </div>
      </Layout>
    );
  }

  const submitNewTask = (columnId: string) => {
    if (!newTaskTitle.trim()) { setAddingInColumn(null); return; }
    const task = createTask(board.id, columnId, newTaskTitle.trim());
    toast.success("Task created");
    setNewTaskTitle("");
    setAddingInColumn(null);
    setSelectedTask(task);
  };

  const handleAddColumn = () => {
    if (!newColumnTitle.trim()) return;
    addColumn(board.id, newColumnTitle.trim());
    toast.success(`Column "${newColumnTitle}" added`);
    setNewColumnTitle("");
    setShowAddColumn(false);
  };

  // Reorder Columns
  const handleMoveColumn = (fromIdx: number, toIdx: number) => {
    const order = [...(columnOrders[board.id] || boardColumns.map(c => c.id))];

    // Guarantee sync of any un-mapped column IDs
    boardColumns.forEach(c => {
      if (!order.includes(c.id)) order.push(c.id);
    });

    const [removed] = order.splice(fromIdx, 1);
    order.splice(toIdx, 0, removed);

    const updated = { ...columnOrders, [board.id]: order };
    setColumnOrders(updated);
    localStorage.setItem("hactiq_column_order", JSON.stringify(updated));
  };

  // Reorder task positions
  const handleMoveCardPosition = (taskId: string, direction: "up" | "down") => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const columnId = task.columnId;
    const colTasks = tasks.filter(t => t.columnId === columnId);
    const order = [...(taskOrders[columnId] || colTasks.map(t => t.id))];

    // Ensure all current tasks exist in ordering array
    colTasks.forEach(t => {
      if (!order.includes(t.id)) order.push(t.id);
    });

    const index = order.indexOf(taskId);
    if (index === -1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < order.length) {
      const temp = order[index];
      order[index] = order[targetIndex];
      order[targetIndex] = temp;
      
      const updated = { ...taskOrders, [columnId]: order };
      setTaskOrders(updated);
      localStorage.setItem("hactiq_task_order", JSON.stringify(updated));
      toast.success("Card position updated");
    }
  };

  const handleShuffleCards = (columnId: string) => {
    const colTasks = tasks.filter(t => t.columnId === columnId);
    if (colTasks.length <= 1) {
      toast.info("Need more than 1 card to shuffle!");
      return;
    }
    const shuffledIds = colTasks.map(t => t.id).sort(() => Math.random() - 0.5);
    const updated = { ...taskOrders, [columnId]: shuffledIds };
    setTaskOrders(updated);
    localStorage.setItem("hactiq_task_order", JSON.stringify(updated));
    toast.success("Cards shuffled!");
  };

  // Reorder card via drag-and-drop onto another card
  const handleDropCardOnCard = (draggedId: string, targetId: string) => {
    const targetTask = tasks.find(t => t.id === targetId);
    if (!targetTask) return;

    const columnId = targetTask.columnId;
    const draggedTask = tasks.find(t => t.id === draggedId);
    if (draggedTask && draggedTask.columnId !== columnId) {
      moveTask(draggedId, columnId);
    }

    const colTasks = tasks.filter(t => t.columnId === columnId);
    const order = [...(taskOrders[columnId] || colTasks.map(t => t.id))];

    // Remove dragged item from order, then insert it immediately before targetId
    const filteredOrder = order.filter(id => id !== draggedId);
    const targetIdx = filteredOrder.indexOf(targetId);
    
    if (targetIdx !== -1) {
      filteredOrder.splice(targetIdx, 0, draggedId);
    } else {
      filteredOrder.push(draggedId);
    }

    const updated = { ...taskOrders, [columnId]: filteredOrder };
    setTaskOrders(updated);
    localStorage.setItem("hactiq_task_order", JSON.stringify(updated));
    toast.success("Card order updated");
  };

  // Mobile arrow movement transitions
  const handleMoveTaskMobile = (taskId: string, direction: "prev" | "next") => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const currentColIdx = boardColumns.findIndex(c => c.id === task.columnId);
    if (currentColIdx === -1) return;

    let targetColIdx = direction === "next" ? currentColIdx + 1 : currentColIdx - 1;
    if (targetColIdx >= 0 && targetColIdx < boardColumns.length) {
      const targetCol = boardColumns[targetColIdx];
      moveTask(taskId, targetCol.id);
      toast.success(`Task moved to ${targetCol.title}`);
    }
  };

  // Board progress rate
  const boardTasks = useMemo(() => {
    if (!board) return [];
    return tasks.filter(t => t && (t.boardId === board.id || (t as any).board_id === board.id));
  }, [tasks, board]);

  const doneTasksCount = boardTasks.filter(t => {
    const col = boardColumns.find(c => c && c.id === t.columnId);
    return col?.title?.toLowerCase() === "done" || col?.title?.toLowerCase() === "completed";
  }).length;
  const boardProgressPercentage = boardTasks.length > 0 ? Math.round((doneTasksCount / boardTasks.length) * 100) : 0;

  return (
    <DndContext sensors={sensors} collisionDetection={collisionDetectionStrategy} onDragEnd={handleDragEnd}>
      <Layout title={board.name}>
        <div className="flex flex-col h-full overflow-hidden select-none relative">
          {/* Board topbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 border-b border-border/40 bg-card/25 backdrop-blur-md shrink-0 relative z-10">
            <div className="flex items-center gap-3.5 min-w-0">
              <button 
                onClick={() => navigate("/boards")} 
                className="p-2 text-muted-foreground hover:text-foreground hover:bg-muted/80 rounded-xl transition cursor-pointer"
                title="Back to Workspaces"
              >
                <ArrowLeft size={16} />
              </button>
              {/* Workspace Initials Logo (Triggers Edit Modal on click) */}
              <button
                onClick={() => setShowEditBoard(true)}
                title="Edit Workspace Details"
                style={{ 
                  color: board.color || "#6366f1",
                  borderColor: `${board.color || "#6366f1"}4d`,
                  background: `linear-gradient(to top right, ${board.color || "#6366f1"}33, ${board.color || "#6366f1"}0d)`,
                  boxShadow: `0 0 15px ${(board.color || "#6366f1")}14`
                }}
                className="w-11 h-11 rounded-2xl border flex items-center justify-center font-black text-sm hover:scale-105 transition-all duration-200 shrink-0 cursor-pointer"
              >
                {(board.name || "").trim().slice(0, 2).toUpperCase() || "WS"}
              </button>

              <div className="min-w-0">
                <h2 className="text-lg font-extrabold text-foreground truncate">{board.name}</h2>
                <p className="text-xs text-muted-foreground truncate max-w-md">{board.description || "No description provided."}</p>
              </div>
            </div>

            {/* Collaborators, Progress, Share, and Stage creation */}
            <div className="flex items-center gap-3 self-end sm:self-center shrink-0 flex-wrap">
              {/* Viewer Mode Badge */}
              {isViewer && (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold">
                  <Eye size={13} />
                  <span>Viewer Mode</span>
                </div>
              )}

              {/* Collaborators Avatar Stack */}
              <button
                onClick={() => setShowShareDialog(true)}
                className="flex items-center -space-x-2 hover:opacity-85 transition cursor-pointer p-0.5"
                title="View collaborators & invite friends"
              >
                <div 
                  className="w-7 h-7 rounded-full border-2 border-background flex items-center justify-center font-bold text-[11px] shadow-sm bg-primary/20 text-primary shrink-0"
                  title={`${ownerName} (${isOwner ? "You - Owner" : "Owner"})`}
                >
                  {ownerAvatar}
                </div>
                {members.slice(0, 3).map((m, idx) => (
                  <div
                    key={m.id || idx}
                    className="w-7 h-7 rounded-full border-2 border-background flex items-center justify-center font-bold text-[11px] shadow-sm bg-muted text-foreground shrink-0"
                    title={`${m.name || m.email} (${m.role})`}
                  >
                    {m.avatar || "U"}
                  </div>
                ))}
                {members.length > 3 && (
                  <div className="w-7 h-7 rounded-full border-2 border-background flex items-center justify-center font-bold text-[9px] bg-card text-muted-foreground border shrink-0">
                    +{members.length - 3}
                  </div>
                )}
              </button>

              {/* 1-Click Share Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowShareDialog(true)}
                className="font-bold gap-1.5 cursor-pointer text-xs h-8 border-primary/30 text-primary hover:bg-primary/10"
              >
                <UserPlus size={13} /> Share
              </Button>

              {boardTasks.length > 0 && (
                <div className="flex items-center gap-2.5 bg-muted/30 border border-border/30 rounded-xl px-3 py-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Progress</span>
                  <div className="w-20">
                    <Progress value={boardProgressPercentage} className="h-1" />
                  </div>
                  <span className="text-[10px] font-black text-foreground">{boardProgressPercentage}%</span>
                </div>
              )}
              
              {!isViewer && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddColumn(true)}
                  className="font-bold gap-1 cursor-pointer h-8 text-xs"
                >
                  <Plus size={14} /> Add Stage
                </Button>
              )}
            </div>
          </div>

          {/* Columns Horizontal Track */}
          <div className="flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-background/5 relative z-10">
            <div className="flex gap-5 p-6 h-full items-start w-full">
              {boardColumns.map((col, idx) => {
                const rawTasks = tasks.filter(t => t && (t.columnId === col.id || (t as any).column_id === col.id) && (t.boardId === board.id || (t as any).board_id === board.id));
                const order = taskOrders[col.id] || [];
                
                // Sort according to client taskOrders
                const colTasks = [...rawTasks].sort((a, b) => {
                  const idxA = order.indexOf(a.id);
                  const idxB = order.indexOf(b.id);
                  if (idxA === -1 && idxB === -1) return 0;
                  if (idxA === -1) return 1;
                  if (idxB === -1) return -1;
                  return idxA - idxB;
                });

                return (
                  <div key={col.id} className="flex flex-col gap-3.5 flex-1 min-w-[280px]">
                    <Column
                      columnId={col.id}
                      title={col.title}
                      tasks={colTasks}
                      boardId={board.id}
                      index={idx}
                      isMobile={isMobile}
                      onAddTask={() => { setAddingInColumn(col.id); setNewTaskTitle(""); }}
                      onEditTitle={(t) => updateColumn(col.id, t)}
                      onDelete={() => { deleteColumn(col.id); toast.success("Column deleted"); }}
                      onShuffle={() => handleShuffleCards(col.id)}
                      onTaskClick={setSelectedTask}
                      onMoveColumn={handleMoveColumn}
                      canMoveLeft={idx > 0}
                      canMoveRight={idx < boardColumns.length - 1}
                      onMoveTask={handleMoveTaskMobile}
                      onMoveCardUp={(tid) => handleMoveCardPosition(tid, "up")}
                      onMoveCardDown={(tid) => handleMoveCardPosition(tid, "down")}
                      onDropCardOnCard={handleDropCardOnCard}
                      boardColor={board.color || "#6366f1"}
                    />
                    
                    {/* Inline new task input box */}
                    {addingInColumn === col.id && (
                      <div 
                        style={{ 
                          borderColor: `${board.color || "#6366f1"}50`, 
                          boxShadow: `0 4px 20px ${(board.color || "#6366f1")}14` 
                        }}
                        className="w-full bg-card border rounded-2xl p-4.5 shadow-xl animate-in zoom-in-95 duration-100"
                      >
                        <textarea
                          autoFocus
                          value={newTaskTitle}
                          onChange={e => setNewTaskTitle(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitNewTask(col.id); }
                            if (e.key === "Escape") setAddingInColumn(null);
                          }}
                          placeholder="What needs to be done?"
                          rows={2}
                          className="w-full bg-transparent text-sm outline-none resize-none text-foreground placeholder:text-muted-foreground/60 leading-relaxed"
                        />
                        <div className="flex gap-2.5 mt-3 border-t border-border/10 pt-2.5">
                          <button
                            onClick={() => submitNewTask(col.id)}
                            style={{ backgroundColor: board.color || "#6366f1" }}
                            className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-white font-semibold rounded-lg hover:opacity-90 active:scale-95 transition cursor-pointer"
                          >
                            <Check size={12} /> Add
                          </button>
                          <button 
                            onClick={() => setAddingInColumn(null)} 
                            className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-accent cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Task Detail Modal */}
        {selectedTask && (
          <TaskDetail task={selectedTask} onClose={() => setSelectedTask(null)} />
        )}

        {/* Add Stage Modal */}
        <Dialog open={showAddColumn} onOpenChange={setShowAddColumn}>
          <DialogContent className="w-[95%] sm:max-w-[420px] p-6 rounded-3xl border-primary/20 bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 shadow-[0_0_50px_rgba(99,102,241,0.15)] overflow-hidden">
            {/* Ambient Background Spotlights */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-primary/20 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-purple-500/20 rounded-full blur-[80px] pointer-events-none" />

            <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-b from-primary/20 to-purple-500/10 border border-primary/30 flex items-center justify-center text-primary shadow-[0_0_30px_rgba(99,102,241,0.3)] shrink-0 group overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-purple-500/10" />
                <LayoutGrid size={26} className="relative z-10 text-primary drop-shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              </div>
              <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">Add Workflow Stage</DialogTitle>
              <p className="text-xs text-muted-foreground max-w-xs">
                Create a new stage/column to organize tasks in your custom project pipeline.
              </p>
            </DialogHeader>

            <div className="space-y-4 py-2 relative z-10">
              <div className="space-y-2">
                <Label htmlFor="stage-title" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Stage Title</Label>
                <Input
                  id="stage-title"
                  autoFocus
                  value={newColumnTitle}
                  onChange={e => setNewColumnTitle(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleAddColumn()}
                  placeholder="e.g. Backlog, Testing, Done"
                  className="bg-muted/15 border-border/80 focus-visible:ring-primary/45 font-semibold text-sm h-11 rounded-xl"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="space-y-2 pt-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Quick Presets</span>
                <div className="flex flex-wrap gap-2.5">
                  {[
                    { name: "Backlog", color: "#94a3b8", bg: "#94a3b815" },
                    { name: "In Review", color: "#a78bfa", bg: "#a78bfa15" },
                    { name: "Testing", color: "#fbbf24", bg: "#fbbf2415" },
                    { name: "Completed", color: "#34d399", bg: "#34d39915" },
                    { name: "Icebox", color: "#60a5fa", bg: "#60a5fa15" },
                  ].map(preset => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setNewColumnTitle(preset.name)}
                      className="px-3.5 py-1.5 rounded-xl border transition-all duration-200 cursor-pointer text-xs font-extrabold flex items-center gap-1.5 hover:scale-105 active:scale-95 shadow-xs"
                      style={{
                        borderColor: `${preset.color}35`,
                        backgroundColor: preset.bg,
                        color: preset.color
                      }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: preset.color }} />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2.5 sm:gap-0 pt-4 border-t border-border/40 flex-col-reverse sm:flex-row mt-2 relative z-10">
              <Button type="button" variant="outline" onClick={() => setShowAddColumn(false)} className="flex-1 cursor-pointer font-extrabold rounded-xl h-11">
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleAddColumn}
                disabled={!newColumnTitle.trim()}
                className="flex-1 cursor-pointer font-extrabold bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 hover:shadow-[0_0_20px_rgba(99,102,241,0.4)] transition-all duration-200 border-0 h-11 rounded-xl text-white disabled:opacity-40 disabled:scale-100"
              >
                Add Stage
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Board Modal */}
        <Dialog open={showEditBoard} onOpenChange={setShowEditBoard}>
          <DialogContent 
            style={{ 
              borderColor: `${editBoardColor}40`,
              boxShadow: `0 0 50px ${editBoardColor}26`
            }}
            className="w-[95%] sm:max-w-[440px] p-6 rounded-3xl bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
          >
            {/* Ambient Background Spotlights */}
            <div 
              style={{ backgroundColor: editBoardColor }}
              className="absolute -top-24 -left-24 w-48 h-48 opacity-20 rounded-full blur-[80px] pointer-events-none" 
            />
            <div 
              style={{ backgroundColor: editBoardColor }}
              className="absolute -bottom-24 -right-24 w-48 h-48 opacity-10 rounded-full blur-[80px] pointer-events-none" 
            />

            <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
              <div 
                style={{
                  borderColor: `${editBoardColor}4d`,
                  background: `linear-gradient(to bottom, ${editBoardColor}33, ${editBoardColor}0d)`,
                  boxShadow: `0 0 30px ${editBoardColor}4d`,
                  color: editBoardColor
                }}
                className="relative w-16 h-16 rounded-2xl border flex items-center justify-center font-black text-xl shrink-0 group overflow-hidden"
              >
                <div 
                  style={{
                    background: `linear-gradient(to right, ${editBoardColor}1a, ${editBoardColor}0d)`
                  }}
                  className="absolute inset-0 animate-pulse" 
                />
                <span 
                  style={{
                    textShadow: `0 0 8px ${editBoardColor}99`
                  }}
                  className="relative z-10 font-black text-xl"
                >
                  {(editBoardName || "").trim().slice(0, 2).toUpperCase() || "WS"}
                </span>
              </div>
              <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">Edit Workspace</DialogTitle>
              <p className="text-xs text-muted-foreground max-w-xs">
                Update your workspace information and color settings.
              </p>
            </DialogHeader>

            <div className="space-y-4 py-2 relative z-10">
              <div className="space-y-1.5">
                <Label htmlFor="board-edit-name" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Workspace Name</Label>
                <Input
                  id="board-edit-name"
                  value={editBoardName}
                  onChange={e => setEditBoardName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleUpdateBoard()}
                  placeholder="Workspace name..."
                  className="bg-muted/15 border-border/80 focus-visible:ring-primary/45 font-semibold text-sm h-11 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="board-edit-desc" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Description (optional)</Label>
                <Textarea
                  id="board-edit-desc"
                  value={editBoardDesc}
                  onChange={e => setEditBoardDesc(e.target.value)}
                  placeholder="What's this workspace for?"
                  rows={3}
                  className="bg-muted/15 border-border/80 focus-visible:ring-primary/45 text-sm resize-none rounded-xl"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Color Theme Accent</Label>
                <div className="flex gap-2.5 flex-wrap">
                  {[
                    "#6366f1", "#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ef4444", "#14b8a6"
                  ].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditBoardColor(c)}
                      className={`w-7 h-7 rounded-full transition-all border-2 border-transparent cursor-pointer ${
                        editBoardColor === c 
                          ? "scale-110 border-white dark:border-black shadow-[0_0_8px_rgba(99,102,241,0.5)]" 
                          : "hover:scale-105 opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2.5 sm:gap-0 pt-4 border-t border-border/40 flex-col-reverse sm:flex-row mt-2 relative z-10">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowEditBoard(false)}
                className="flex-1 cursor-pointer font-extrabold rounded-xl h-11"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleUpdateBoard}
                disabled={!editBoardName.trim()}
                className="flex-1 cursor-pointer font-extrabold bg-white hover:bg-white/90 text-black border border-white h-11 rounded-xl disabled:opacity-40"
              >
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* 1-Click Collaboration & Member Share Dialog */}
        <ShareBoardDialog 
          board={board} 
          open={showShareDialog} 
          onOpenChange={setShowShareDialog} 
        />
      </Layout>
    </DndContext>
  );
}
