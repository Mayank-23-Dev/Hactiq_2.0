import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { Plus, Trash2, Calendar, CheckSquare, X, Grid3x3, Edit2, Info, Sparkles, LayoutGrid } from "lucide-react";
import { toast } from "sonner";
import { useApp, Board, Task } from "../app/store";
import { Layout } from "../app/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { callGroqAPI } from "../lib/groq";

interface ParsedTask {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  assignees: string[];
  labels: string[];
  subtasks: { title: string; done: boolean }[];
}

interface ParsedColumn {
  title: string;
  tasks: ParsedTask[];
}

interface ParsedWorkspace {
  name: string;
  description: string;
  color: string;
  columns: ParsedColumn[];
}

function parseWorkspaceTxt(content: string): ParsedWorkspace {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  
  // Check if it's the standard Hactiq format
  const isStandardFormat = lines.some(line => {
    const lower = line.toLowerCase();
    return lower.startsWith("workspace:") || lower.startsWith("stage:") || lower.startsWith("task:");
  });

  if (isStandardFormat) {
    let name = "";
    let description = "";
    let color = "";
    let columns: ParsedColumn[] = [];
    let currentColumn: ParsedColumn | null = null;
    let currentTask: ParsedTask | null = null;
    
    for (let line of lines) {
      if (line.toLowerCase().startsWith("workspace:") || line.toLowerCase().startsWith("name:")) {
        name = line.substring(line.indexOf(":") + 1).trim();
        continue;
      }
      if (line.toLowerCase().startsWith("workspace_description:") || line.toLowerCase().startsWith("description:")) {
        if (currentTask) {
          currentTask.description = line.substring(line.indexOf(":") + 1).trim();
        } else {
          description = line.substring(line.indexOf(":") + 1).trim();
        }
        continue;
      }
      if (line.toLowerCase().startsWith("color:") || line.toLowerCase().startsWith("theme:")) {
        color = line.substring(line.indexOf(":") + 1).trim();
        continue;
      }
      if (line.toLowerCase().startsWith("stage:") || line.toLowerCase().startsWith("column:")) {
        const colTitle = line.substring(line.indexOf(":") + 1).trim();
        currentColumn = { title: colTitle, tasks: [] };
        columns.push(currentColumn);
        currentTask = null;
        continue;
      }
      if (line.toLowerCase().startsWith("task:")) {
        const taskTitle = line.substring(line.indexOf(":") + 1).trim();
        currentTask = {
          title: taskTitle,
          description: "",
          priority: "medium",
          dueDate: "",
          assignees: [],
          labels: [],
          subtasks: []
        };
        if (currentColumn) {
          currentColumn.tasks.push(currentTask);
        } else {
          currentColumn = { title: "To Do", tasks: [currentTask] };
          columns.push(currentColumn);
        }
        continue;
      }
      if (currentTask) {
        if (line.toLowerCase().startsWith("priority:")) {
          const val = line.substring(line.indexOf(":") + 1).trim().toLowerCase();
          if (val.includes("high")) {
            currentTask.priority = "high";
          } else if (val.includes("low")) {
            currentTask.priority = "low";
          } else {
            currentTask.priority = "medium";
          }
        } else if (line.toLowerCase().startsWith("duedate:") || line.toLowerCase().startsWith("due_date:")) {
          currentTask.dueDate = line.substring(line.indexOf(":") + 1).trim();
        } else if (line.toLowerCase().startsWith("assignee:") || line.toLowerCase().startsWith("assignees:")) {
          const val = line.substring(line.indexOf(":") + 1).trim();
          currentTask.assignees = val.split(",").map(s => s.trim()).filter(Boolean);
        } else if (line.toLowerCase().startsWith("labels:") || line.toLowerCase().startsWith("label:")) {
          const val = line.substring(line.indexOf(":") + 1).trim();
          currentTask.labels = val.split(",").map(s => s.trim()).filter(Boolean);
        } else if (line.toLowerCase().startsWith("subtask:")) {
          const val = line.substring(line.indexOf(":") + 1).trim();
          currentTask.subtasks.push({ title: val, done: false });
        }
      }
    }
    
    return {
      name: name || "Imported Workspace",
      description: description || "Imported from .txt file",
      color: color || COLORS[0],
      columns: columns.length > 0 ? columns : [
        { title: "To Do", tasks: [] },
        { title: "In Progress", tasks: [] },
        { title: "Done", tasks: [] }
      ]
    };
  } else {
    // Freeform Syllabus/Roadmap Parser!
    let name = "";
    let description = "";
    let columns: ParsedColumn[] = [];
    let currentColumn: ParsedColumn | null = null;
    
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
        currentColumn = { title: line.replace(/^[#\s\-*]+/g, "").trim(), tasks: [] };
        columns.push(currentColumn);
        continue;
      }
      
      const numberMatch = line.match(/^(\d+[\.\-\)]|\-|\*)\s*(.*)$/);
      if (numberMatch) {
        const taskTitle = numberMatch[2].trim();
        if (taskTitle) {
          const task: ParsedTask = {
            title: taskTitle,
            description: "",
            priority: "medium",
            dueDate: "",
            assignees: [],
            labels: [],
            subtasks: []
          };
          
          if (currentColumn) {
            currentColumn.tasks.push(task);
          } else {
            currentColumn = { title: "General", tasks: [task] };
            columns.push(currentColumn);
          }
        }
      } else {
        if (currentColumn && currentColumn.tasks.length > 0) {
          const prevTask = currentColumn.tasks[currentColumn.tasks.length - 1];
          if (prevTask.description) {
            prevTask.description += "\n" + line;
          } else {
            prevTask.description = line;
          }
        } else if (!description) {
          description = line;
        }
      }
    }
    
    return {
      name: name || "DSA Roadmap",
      description: description || "Imported Syllabus/Roadmap",
      color: COLORS[0],
      columns: columns.length > 0 ? columns : [
        { title: "To Do", tasks: [] },
        { title: "In Progress", tasks: [] },
        { title: "Done", tasks: [] }
      ]
    };
  }
}

const COLORS = [
  "#6366f1", // Indigo
  "#ec4899", // Pink
  "#f59e0b", // Amber
  "#10b981", // Emerald
  "#3b82f6", // Blue
  "#8b5cf6", // Violet
  "#ef4444", // Red
  "#14b8a6", // Teal
];

function hexToRgb(hex: string): string {
  let c = hex.substring(1);
  if (c.length === 3) {
    c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  }
  const num = parseInt(c, 16);
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export default function WorkspacesPage() {
  const { 
    boards, 
    columns, 
    tasks, 
    createBoard, 
    updateBoard, 
    deleteBoard,
    addColumn,
    createTask,
    updateTask,
    groqApiKey,
    isLoadingData,
    isFriendView,
    viewingFriendDashboard,
    isLoadingFriendDashboard
  } = useApp();
  
  const navigate = useNavigate();

  // Create Workspace Dialog state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newColor, setNewColor] = useState(COLORS[0]);

  // AI & File configuration
  const [importedData, setImportedData] = useState<ParsedWorkspace | null>(null);
  const [showFormatGuide, setShowFormatGuide] = useState(false);
  const [creationMode, setCreationMode] = useState<"manual" | "import">("manual");

  // Edit Workspace Dialog state
  const [editingBoard, setEditingBoard] = useState<Board | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editColor, setEditColor] = useState(COLORS[0]);

  // Delete Confirmation Dialog state
  const [deleteConfirmBoard, setDeleteConfirmBoard] = useState<Board | null>(null);

  // Sync edit form fields when editingBoard changes
  useEffect(() => {
    if (editingBoard) {
      setEditName(editingBoard.name);
      setEditDesc(editingBoard.description || "");
      setEditColor(editingBoard.color || COLORS[0]);
    }
  }, [editingBoard]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      try {
        const parsed = parseWorkspaceTxt(text);
        setNewName(parsed.name);
        setNewDesc(parsed.description);
        setNewColor(parsed.color);
        setImportedData(parsed);
        const taskCount = parsed.columns.reduce((acc, c) => acc + c.tasks.length, 0);
        toast.success(`Loaded workspace configuration: "${parsed.name}" with ${taskCount} tasks!`);
      } catch (err) {
        toast.error("Failed to parse .txt file. Check format.");
      }
    };
    reader.readAsText(file);
  };

  const handleCreate = () => {
    if (!newName.trim()) return;
    const result = createBoard(newName.trim(), newDesc.trim(), newColor);
    if (!result) return;

    const { board: newBoard, columns: defaultCols, dbPromise } = result;

    if (importedData && importedData.columns.length > 0) {
      const activeCols = [...defaultCols];
      
      const processImport = async () => {
        if (dbPromise) {
          try {
            await dbPromise;
          } catch (e) {
            toast.error("Failed to initialize workspace in database.");
            return;
          }
        }

        for (const parsedCol of importedData.columns) {
          let col = activeCols.find(c => c.title.toLowerCase() === parsedCol.title.toLowerCase());
          if (!col) {
            col = addColumn(newBoard.id, parsedCol.title);
            await new Promise(resolve => setTimeout(resolve, 300));
          }
          
          for (const parsedTask of parsedCol.tasks) {
            createTask(newBoard.id, col.id, parsedTask.title, {
              description: parsedTask.description,
              priority: parsedTask.priority,
              dueDate: parsedTask.dueDate,
              labels: parsedTask.labels,
              subtasks: parsedTask.subtasks.map((st, idx) => ({
                id: `st_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 5)}`,
                title: st.title,
                done: st.done
              }))
            });
            await new Promise(resolve => setTimeout(resolve, 150));
          }
        }
      };
      processImport();
    }

    toast.success(`Workspace "${newName}" created successfully`);
    setNewName("");
    setNewDesc("");
    setNewColor(COLORS[0]);
    setImportedData(null);
    setShowCreate(false);
  };

  const handleUpdate = () => {
    if (!editingBoard || !editName.trim()) return;
    updateBoard(editingBoard.id, {
      name: editName.trim(),
      description: editDesc.trim(),
      color: editColor
    });
    toast.success(`Workspace "${editName}" updated`);
    setEditingBoard(null);
  };

  const handleDelete = () => {
    if (!deleteConfirmBoard) return;
    deleteBoard(deleteConfirmBoard.id);
    toast.success(`Workspace "${deleteConfirmBoard.name}" deleted`);
    setDeleteConfirmBoard(null);
  };

  const getTaskCount = (boardId: string) => tasks.filter(t => t.boardId === boardId).length;

  return (
    <Layout title={isFriendView ? `${viewingFriendDashboard?.ownerName || "Friend"}'s Workspaces` : "Workspaces"}>
      <div className="p-6 max-w-7xl mx-auto space-y-8 select-none">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2.5">
              <Grid3x3 className="w-8 h-8 text-primary animate-pulse" />
              {isFriendView ? `${viewingFriendDashboard?.ownerName || "Friend"}'s Workspaces` : "Workspaces"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              {isFriendView 
                ? `Viewing ${viewingFriendDashboard?.ownerName || "friend"}'s collaborative workspaces in read-only mode.` 
                : "Manage your projects, task boards, and collaborative workspaces."}
            </p>
          </div>
          {!isFriendView && (
            <Button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 font-extrabold shadow-md cursor-pointer hover:shadow-lg transition-all bg-white hover:bg-white/90 text-black border border-white hover:scale-[1.02] active:scale-[0.98] h-10 px-4 rounded-xl shrink-0"
            >
              <Plus size={16} className="text-black" /> New Workspace
            </Button>
          )}
        </div>

        {/* Grid (Forces 1 Card Per Row) */}
        <div className="grid grid-cols-1 gap-6">
          {isLoadingData || isLoadingFriendDashboard ? (
            <>
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="bg-card/50 border border-border/80 rounded-3xl p-6 min-h-[120px] flex flex-col sm:flex-row justify-between items-center animate-pulse gap-6"
                >
                  <div className="flex items-center gap-4 flex-1 w-full">
                    <div className="w-14 h-14 bg-muted rounded-2xl shrink-0" />
                    <div className="space-y-3 w-full">
                      <div className="h-5 bg-muted rounded w-1/3" />
                      <div className="h-4 bg-muted rounded w-2/3" />
                    </div>
                  </div>
                  <div className="flex gap-4 shrink-0 w-full sm:w-auto">
                    <div className="h-10 w-24 bg-muted rounded-2xl" />
                    <div className="h-10 w-24 bg-muted rounded-2xl" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              {boards.map(board => {
                const boardTasks = tasks.filter(t => t && (t.boardId === board.id || (t as any).board_id === board.id));
                const count = boardTasks.length;
                const boardCols = columns.filter(c => c && (c.boardId === board.id || (c as any).board_id === board.id));

                let totalSubtasks = 0;
                let doneSubtasks = 0;
                let weightedProgressSum = 0;
                let doneTasksCount = 0;

                boardTasks.forEach(task => {
                  const col = boardCols.find(c => c.id === task.columnId);
                  const isColDone = col?.title?.toLowerCase() === "done" || 
                                    (boardCols.length > 0 && boardCols[boardCols.length - 1]?.id === task.columnId);
                  const subs = task.subtasks || [];

                  if (subs.length > 0) {
                    const dSubs = subs.filter(s => s && s.done).length;
                    totalSubtasks += subs.length;
                    doneSubtasks += dSubs;
                    const taskRatio = dSubs / subs.length;

                    if (isColDone || dSubs === subs.length) {
                      doneTasksCount++;
                      weightedProgressSum += 1;
                    } else {
                      weightedProgressSum += taskRatio;
                    }
                  } else {
                    if (isColDone) {
                      doneTasksCount++;
                      weightedProgressSum += 1;
                    }
                  }
                });

                const completionPercentage = count > 0 ? Math.round((weightedProgressSum / count) * 100) : 0;
                const rgbColor = hexToRgb(board.color || "#6366f1");
                const initials = board.name.trim().slice(0, 2).toUpperCase() || "WS";

                return (
                  <div
                    key={board.id}
                    onClick={() => navigate(`/board/${board.id}`)}
                    style={{ 
                      "--board-color": board.color || "#6366f1", 
                      "--board-color-rgb": rgbColor 
                    } as React.CSSProperties}
                    className="group relative bg-gradient-to-br from-card/85 to-card/45 border border-border/80 backdrop-blur-md rounded-3xl p-6 cursor-pointer hover:border-[var(--board-color)] hover:shadow-[0_12px_30px_rgba(var(--board-color-rgb),0.12)] transition-all duration-300 flex flex-col lg:flex-row lg:items-center justify-between gap-6 overflow-hidden"
                  >
                    {/* Color Accent Indicator Strip */}
                    <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-gradient-to-b from-[var(--board-color)] to-[var(--board-color)]/60 opacity-85" />
                    <div className="absolute -top-12 -left-12 w-24 h-24 bg-[var(--board-color)]/5 rounded-full blur-2xl group-hover:bg-[var(--board-color)]/10 transition-colors" />

                    {/* Left Section: Logo & Workspace details */}
                    <div className="flex items-start sm:items-center gap-4.5 min-w-0 lg:max-w-md flex-grow flex-shrink flex-1 pl-2">
                      {/* Initials Badge Logo */}
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[var(--board-color)]/20 to-[var(--board-color)]/5 border border-[var(--board-color)]/30 flex items-center justify-center text-[var(--board-color)] font-black text-lg shadow-[0_0_15px_rgba(var(--board-color-rgb),0.08)] group-hover:scale-105 transition-transform duration-300 shrink-0">
                        {initials}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <h4 className="font-extrabold text-foreground text-lg leading-snug group-hover:text-primary transition-colors truncate">
                          {board.name}
                        </h4>
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed pr-2">
                          {board.description || "No description provided."}
                        </p>
                      </div>
                    </div>

                    {/* Middle Section: Workflow stages preview */}
                    <div className="flex flex-col gap-1.5 shrink-0 lg:max-w-xs min-w-[150px]">
                      <span className="text-[9px] font-black text-muted-foreground/85 uppercase tracking-wider block">Pipeline Stages</span>
                      {boardCols.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {boardCols.slice(0, 3).map(col => (
                            <span 
                              key={col.id} 
                              className="text-[9px] font-extrabold text-foreground bg-muted/45 border border-border/40 px-2.5 py-1 rounded-xl shrink-0"
                            >
                              {col.title}
                            </span>
                          ))}
                          {boardCols.length > 3 && (
                            <span className="text-[9px] font-extrabold text-muted-foreground bg-muted/20 border border-border/20 px-2 py-1 rounded-xl shrink-0">
                              +{boardCols.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-muted-foreground italic">No stages configured</span>
                      )}
                    </div>

                    {/* Right Section: Huge statistics blocks */}
                    <div className="flex items-center gap-4 sm:gap-6 shrink-0 flex-wrap sm:flex-nowrap">
                      {/* Completion rate block */}
                      <div className="bg-muted/15 border border-border/40 rounded-2xl px-5 py-3 min-w-[120px] flex flex-col justify-center select-none shadow-2xs hover:bg-muted/20 transition-all duration-200">
                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider block leading-none mb-1">Completion</span>
                        <div className="flex items-baseline gap-0.5 mt-0.5">
                          <span className="text-2xl font-black text-foreground leading-none">{completionPercentage}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">%</span>
                        </div>
                      </div>

                      {/* Task metrics block */}
                      <div className="bg-muted/15 border border-border/40 rounded-2xl px-5 py-3 min-w-[120px] flex flex-col justify-center select-none shadow-2xs hover:bg-muted/20 transition-all duration-200">
                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider block leading-none mb-1">Tasks Done</span>
                        <div className="flex items-baseline gap-0.5 mt-0.5">
                          <span className="text-2xl font-black text-foreground leading-none">{doneTasksCount}</span>
                          <span className="text-xs font-bold text-muted-foreground">/ {count}</span>
                        </div>
                        {totalSubtasks > 0 && (
                          <span className="text-[9px] text-muted-foreground/80 font-semibold mt-1">
                            {doneSubtasks}/{totalSubtasks} subtasks
                          </span>
                        )}
                      </div>

                      {/* Dynamic Progress tracker */}
                      {count > 0 && (
                        <div className="hidden xl:flex flex-col justify-center w-36 space-y-1.5 pr-2 select-none">
                          <div className="flex justify-between items-center text-[9px] font-black text-muted-foreground uppercase tracking-wider">
                            <span>Progress Track</span>
                            <span>{completionPercentage}%</span>
                          </div>
                          <div className="h-2.5 bg-muted rounded-full overflow-hidden border border-border/30">
                            <div 
                              className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-[var(--board-color)] to-[var(--board-color)]/70 shadow-[0_0_10px_rgba(var(--board-color-rgb),0.3)]" 
                              style={{ width: `${completionPercentage}%` }} 
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Metadata & Actions block */}
                    <div className="flex items-center lg:flex-col lg:items-end justify-between lg:justify-center gap-4 lg:gap-2 border-t lg:border-t-0 border-border/20 pt-4 lg:pt-0 shrink-0 select-none">
                      <div className="text-[10px] text-muted-foreground font-bold flex items-center gap-1.5 bg-muted/20 px-2.5 py-1.5 rounded-xl border border-border/30">
                        <Calendar size={11} className="text-muted-foreground" />
                        {board.lastModified}
                      </div>
                      
                      {/* Action buttons (Owner / Editor only) */}
                      {!isFriendView && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingBoard(board);
                            }}
                            className="p-2 rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground transition-all cursor-pointer border border-border/40 bg-card/60"
                            title="Edit Workspace"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmBoard(board);
                            }}
                            className="p-2 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all cursor-pointer border border-border/40 bg-card/60"
                            title="Delete Workspace"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {boards.length === 0 && (
                <div className="bg-card/30 border border-dashed border-border/80 rounded-3xl p-12 text-center space-y-3">
                  <Grid3x3 className="w-10 h-10 text-muted-foreground/50 mx-auto" />
                  <h3 className="text-base font-bold text-foreground">
                    {isFriendView ? `No workspaces found for ${viewingFriendDashboard?.ownerName || "this user"}` : "No workspaces yet"}
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    {isFriendView 
                      ? "This user has not created any project boards or workspaces yet." 
                      : "Create your first workspace to start organizing your projects and workflows."}
                  </p>
                  {!isFriendView && (
                    <Button onClick={() => setShowCreate(true)} className="mt-2 font-bold">
                      <Plus size={15} /> Create Workspace
                    </Button>
                  )}
                </div>
              )}

              {/* Create new card placeholder (Personal mode only) */}
              {!isFriendView && (
                <button
                  onClick={() => setShowCreate(true)}
                  className="group border border-dashed border-border/80 hover:border-primary bg-card/25 hover:bg-primary/5 rounded-3xl p-6 text-muted-foreground hover:text-primary transition-all duration-300 flex flex-col sm:flex-row items-center justify-between gap-4 w-full cursor-pointer hover:shadow-[0_12px_25px_rgba(var(--primary-rgb),0.03)]"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-muted border border-border/60 flex items-center justify-center group-hover:border-primary/40 group-hover:scale-105 transition-all shadow-sm shrink-0">
                      <Plus size={22} className="text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <div className="text-left">
                      <span className="text-base font-extrabold block text-foreground group-hover:text-primary transition-colors">Create New Workspace</span>
                      <span className="text-xs text-muted-foreground mt-0.5 block">Add a custom board layout for your team project</span>
                    </div>
                  </div>
                  <div className="hidden sm:block text-xs font-bold text-muted-foreground bg-muted/20 border border-border/30 px-4 py-2.5 rounded-xl group-hover:text-primary group-hover:border-primary/30 transition-all">
                    Setup Workspace
                  </div>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Board Modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent 
          style={{ 
            borderColor: `${newColor}33`,
            boxShadow: `0 0 50px ${newColor}1a`,
            "--accent-color": newColor
          } as React.CSSProperties}
          className="w-[95%] sm:max-w-[550px] p-7 rounded-3xl bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 shadow-2xl overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-h-[90vh]"
        >
          {/* Ambient Background Spotlights */}
          <div style={{ backgroundColor: newColor }} className="absolute -top-24 -left-24 w-56 h-56 opacity-20 rounded-full blur-[90px] pointer-events-none transition-colors duration-500" />
          <div style={{ backgroundColor: newColor }} className="absolute -bottom-24 -right-24 w-56 h-56 opacity-15 rounded-full blur-[90px] pointer-events-none transition-colors duration-500" />

          <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
            <div 
              style={{ 
                borderColor: `${newColor}40`,
                background: `linear-gradient(to bottom, ${newColor}20, ${newColor}0a)`
              }}
              className="relative w-16 h-16 rounded-2xl border flex items-center justify-center text-primary shadow-lg shrink-0 group overflow-hidden"
            >
              <Sparkles style={{ color: newColor }} size={24} className="relative z-10" />
            </div>
            <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">Create New Workspace</DialogTitle>
            <p className="text-xs text-muted-foreground max-w-xs">
              Organize your goals, tasks, checklists, and workflows in a customizable team workspace.
            </p>
          </DialogHeader>

          <div className="space-y-4 py-2 relative z-10">
            {/* Common fields: Name, Description, Color */}
            <div className="space-y-1.5">
              <Label htmlFor="create-name" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Workspace Name</Label>
              <Input
                id="create-name"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleCreate()}
                placeholder="e.g. Q4 Roadmap or Marketing Plan"
                autoFocus
                className="bg-muted/15 border-border/80 focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]/30 focus-visible:ring-[var(--accent-color)]/30 font-semibold text-sm h-11 rounded-xl transition-all"
              />
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="create-desc" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Description (optional)</Label>
              <Textarea
                id="create-desc"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                placeholder="What's this workspace for?"
                rows={2}
                className="bg-muted/15 border-border/80 focus:border-[var(--accent-color)] focus:ring-1 focus:ring-[var(--accent-color)]/30 focus-visible:ring-[var(--accent-color)]/30 text-sm resize-none rounded-xl transition-all"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Color Theme Accent</Label>
              <div className="flex gap-2.5 flex-wrap">
                {COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={`w-7 h-7 rounded-full transition-all border-2 border-transparent cursor-pointer ${
                      newColor === c 
                        ? "scale-110 border-white dark:border-black shadow-[0_0_8px_rgba(99,102,241,0.5)]" 
                        : "hover:scale-105 opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {/* Tab Switcher */}
            <div className="relative z-10 flex p-1 bg-muted/20 border border-border/10 rounded-2xl gap-1 mt-2 mb-1">
              <button
                type="button"
                onClick={() => setCreationMode("manual")}
                style={{
                  backgroundColor: creationMode === "manual" ? newColor : undefined,
                  color: creationMode === "manual" ? "#ffffff" : undefined
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all duration-300 cursor-pointer ${
                  creationMode === "manual"
                    ? "shadow-md scale-100"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/10 scale-95"
                }`}
              >
                Default Stages
              </button>
              <button
                type="button"
                onClick={() => setCreationMode("import")}
                style={{
                  backgroundColor: creationMode === "import" ? newColor : undefined,
                  color: creationMode === "import" ? "#ffffff" : undefined
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all duration-300 cursor-pointer ${
                  creationMode === "import"
                    ? "shadow-md scale-100"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/10 scale-95"
                }`}
              >
                Import Pipeline (.txt)
              </button>
            </div>

            {/* Tab Content */}
            {creationMode === "manual" ? (
              <div className="animate-in fade-in-50 duration-200 bg-muted/10 border border-border/10 rounded-2xl p-4 text-[10px] text-muted-foreground leading-relaxed">
                <span>Creates standard pipeline columns: <strong>To Do</strong>, <strong>In Progress</strong>, and <strong>Done</strong>. You can rename, add, or delete stages later.</span>
              </div>
            ) : (
              <div className="space-y-4 animate-in fade-in-50 duration-200">
                <div className="space-y-2 bg-muted/20 border border-border/10 rounded-2xl p-3.5 animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center justify-between">
                    <span 
                      style={{ color: newColor }}
                      className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                    >
                      <Sparkles size={11} />
                      Chatbot Prompt Generator
                    </span>
                    <button
                      type="button"
                      style={{
                        backgroundColor: `${newColor}15`,
                        borderColor: `${newColor}30`,
                        color: newColor
                      }}
                      onClick={() => {
                        navigator.clipboard.writeText(`Convert my project idea or task list into a formatted Hactiq workspace configuration file. 
Ensure that every task has a complete description, priority (low, medium, or high), and clear subtasks. 
Do NOT include any due dates (DueDate should be left blank).

Use the following exact formatting:

Workspace: Workspace Name
Description: Workspace Description
Color: #6366f1

Stage: To Do
Task: Task Title
Description: Complete task description detailing what needs to be done.
Priority: high
Labels: Tag1, Tag2
Subtask: First action item
Subtask: Second action item

Stage: In Progress
Task: Next Task Title
Description: Task description...
Priority: medium

Stage: Done

(Use hex colors like #6366f1, #ec4899, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444, #14b8a6)

Here is my project description/tasks:
[PASTE YOUR TASKS OR PROJECT IDEA HERE]`);
                        toast.success("Chatbot prompt copied to clipboard!");
                      }}
                      className="text-[10px] font-bold hover:underline cursor-pointer flex items-center gap-0.5 px-2 py-0.5 rounded-lg border transition-colors"
                    >
                      Copy Prompt
                    </button>
                  </div>
                  <p className="text-[9px] text-muted-foreground leading-relaxed">
                    Copy this prompt and paste it into <strong>ChatGPT, Claude, or Gemini</strong> along with your project outline. It will format your project exactly as needed. Save the response as a <strong>.txt</strong> file and upload it below!
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="create-file-import" className="text-[9px] font-extrabold text-muted-foreground/80 block">Import .txt Configuration File</Label>
                    <button
                      type="button"
                      onClick={() => setShowFormatGuide(!showFormatGuide)}
                      style={{ color: newColor }}
                      className="text-[9px] font-bold hover:underline cursor-pointer transition-colors"
                    >
                      {showFormatGuide ? "Hide Format Guide" : "Show Format Guide"}
                    </button>
                  </div>
                  <Input
                    id="create-file-import"
                    type="file"
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="bg-muted/15 border-border/80 text-xs rounded-xl h-9 file:mr-2 file:py-0 file:px-2 file:h-full file:rounded-md file:border-0 file:text-[9px] file:font-bold file:bg-primary file:text-primary-foreground cursor-pointer focus-visible:ring-primary/45"
                  />
                  
                  {showFormatGuide && (
                    <div className="bg-muted/30 border border-border/40 p-3 rounded-2xl space-y-1.5 text-[10px] text-muted-foreground leading-relaxed animate-in slide-in-from-top-2 duration-200 select-text">
                      <span className="font-extrabold text-foreground uppercase tracking-wider block">Expected .txt Format Guidelines:</span>
                      <pre className="text-[8px] font-mono bg-black/25 p-2 rounded-lg overflow-x-auto text-foreground/85 leading-normal">
{`Workspace: Workspace Name
Description: Workspace Description
Color: #6366f1

Stage: To Do
Task: Task Name
Description: Details of the task
Priority: low / medium / high
DueDate: YYYY-MM-DD
Labels: Label1, Label2
Subtask: First subtask checkbox item
Subtask: Second subtask checkbox item

Stage: In Progress
Task: Next Task Name`}
                      </pre>
                    </div>
                  )}
                </div>

                {importedData && (
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 space-y-2 text-xs animate-in fade-in-50 zoom-in-95 duration-200">
                    <div className="flex justify-between items-center border-b border-emerald-500/10 pb-2">
                      <span className="font-extrabold text-emerald-500 uppercase tracking-wider text-[10px]">Loaded Workspace Specs</span>
                      <button 
                        onClick={() => {
                          setImportedData(null);
                          setNewName("");
                          setNewDesc("");
                          setNewColor(COLORS[0]);
                        }}
                        className="text-emerald-500 hover:text-emerald-400 p-0.5"
                        type="button"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div className="space-y-1 text-foreground/90">
                      <div><strong className="text-muted-foreground">Name:</strong> {newName}</div>
                      {newDesc && <div><strong className="text-muted-foreground">Description:</strong> {newDesc}</div>}
                      <div className="flex items-center gap-1.5">
                        <strong className="text-muted-foreground">Color:</strong>
                        <span className="w-3.5 h-3.5 rounded-full border border-border" style={{ backgroundColor: newColor }} />
                      </div>
                      <div>
                        <strong className="text-muted-foreground">Stages & Tasks:</strong> {importedData.columns.length} stages, {importedData.columns.reduce((acc, c) => acc + c.tasks.length, 0)} tasks total.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2.5 sm:gap-0 pt-4 border-t border-border/40 flex-col-reverse sm:flex-row mt-2 relative z-10">
            <DialogClose asChild>
              <Button type="button" variant="outline" className="flex-1 cursor-pointer font-extrabold rounded-xl h-11">Cancel</Button>
            </DialogClose>
            <Button
              type="button"
              onClick={handleCreate}
              disabled={!newName.trim()}
              className="flex-1 cursor-pointer font-extrabold bg-white hover:bg-white/90 text-black border border-white h-11 rounded-xl disabled:opacity-40"
            >
              Create Workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Board Modal */}
      <Dialog open={!!editingBoard} onOpenChange={(open) => !open && setEditingBoard(null)}>
        <DialogContent 
          style={{ 
            borderColor: `${editColor}40`,
            boxShadow: `0 0 50px ${editColor}26`
          }}
          className="w-[95%] sm:max-w-[440px] p-6 rounded-3xl bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 overflow-hidden"
        >
          {/* Ambient Background Spotlights */}
          <div 
            style={{ backgroundColor: editColor }}
            className="absolute -top-24 -left-24 w-48 h-48 opacity-20 rounded-full blur-[80px] pointer-events-none" 
          />
          <div 
            style={{ backgroundColor: editColor }}
            className="absolute -bottom-24 -right-24 w-48 h-48 opacity-10 rounded-full blur-[80px] pointer-events-none" 
          />

          <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
            <div 
              style={{
                borderColor: `${editColor}4d`,
                background: `linear-gradient(to bottom, ${editColor}33, ${editColor}0d)`,
                boxShadow: `0 0 30px ${editColor}4d`,
                color: editColor
              }}
              className="relative w-16 h-16 rounded-2xl border flex items-center justify-center font-black text-xl shrink-0 group overflow-hidden"
            >
              <div 
                style={{
                  background: `linear-gradient(to right, ${editColor}1a, ${editColor}0d)`
                }}
                className="absolute inset-0 animate-pulse" 
              />
              <span 
                style={{
                  textShadow: `0 0 8px ${editColor}99`
                }}
                className="relative z-10 font-black text-xl"
              >
                {(editName || "").trim().slice(0, 2).toUpperCase() || "WS"}
              </span>
            </div>
            <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">Edit Workspace</DialogTitle>
            <p className="text-xs text-muted-foreground max-w-xs">
              Update your workspace information and color settings.
            </p>
          </DialogHeader>

          <div className="space-y-4 py-2 relative z-10">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Workspace Name</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleUpdate()}
                placeholder="e.g. Q4 Roadmap"
                autoFocus
                className="bg-muted/15 border-border/80 focus-visible:ring-primary/45 font-semibold text-sm h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-desc" className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Description (optional)</Label>
              <Textarea
                id="edit-desc"
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
                placeholder="What's this workspace for?"
                rows={3}
                className="bg-muted/15 border-border/80 focus-visible:ring-primary/45 text-sm resize-none rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 block">Color Theme Accent</Label>
              <div className="flex gap-2.5 flex-wrap">
                {COLORS.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEditColor(c)}
                    className={`w-7 h-7 rounded-full transition-all border-2 border-transparent cursor-pointer ${
                      editColor === c 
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
              onClick={() => setEditingBoard(null)}
              className="flex-1 cursor-pointer font-extrabold rounded-xl h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleUpdate}
              disabled={!editName.trim()}
              className="flex-1 cursor-pointer font-extrabold bg-white hover:bg-white/90 text-black border border-white h-11 rounded-xl disabled:opacity-40"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deleteConfirmBoard} onOpenChange={(open) => !open && setDeleteConfirmBoard(null)}>
        <DialogContent className="w-[95%] sm:max-w-[420px] p-6 rounded-3xl border-destructive/20 bg-background/60 backdrop-blur-2xl animate-in zoom-in-95 duration-200 shadow-[0_0_40px_rgba(239,68,68,0.15)] overflow-hidden">
          {/* Ambient Danger Glow */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-destructive/15 rounded-full blur-[80px] pointer-events-none" />

          <DialogHeader className="flex flex-col items-center text-center space-y-3 pb-2 relative z-10">
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive shadow-[0_0_30px_rgba(239,68,68,0.25)] shrink-0 animate-pulse">
              <Info className="w-7 h-7" />
            </div>
            <DialogTitle className="text-xl font-extrabold tracking-tight text-destructive">Delete Workspace?</DialogTitle>
          </DialogHeader>

          <div className="py-2 space-y-3 relative z-10 text-center sm:text-left">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to permanently delete the workspace <strong className="text-foreground">"{deleteConfirmBoard?.name}"</strong>?
            </p>
            <div className="text-[11px] text-destructive bg-destructive/10 border border-destructive/20 rounded-xl p-3 leading-relaxed font-semibold">
              Warning: This will permanently delete all task boards, columns, custom labels, and tasks associated with this workspace. This action cannot be undone.
            </div>
          </div>

          <DialogFooter className="gap-2.5 sm:gap-0 pt-4 border-t border-border/40 flex-col-reverse sm:flex-row mt-2 relative z-10">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteConfirmBoard(null)}
              className="flex-1 cursor-pointer font-extrabold rounded-xl h-11"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              className="flex-1 cursor-pointer font-extrabold h-11 rounded-xl bg-destructive hover:bg-destructive/90 text-white"
            >
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
