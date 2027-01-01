import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { Plus, Trash2, Calendar, CheckSquare, Check, X, Grid3x3, Edit2, Info, Sparkles, LayoutGrid } from "lucide-react";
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
  "#2563eb", // Electric Blue
  "#16a34a", // Vivid Green
  "#ea580c", // Tangerine
  "#7c3aed", // Lavender
  "#525252", // Steel
  "#0a0a0a", // Ink
  "#dc2626", // Red
  "#0d9488", // Teal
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

  const [quickBoardName, setQuickBoardName] = useState("");

  const handleQuickCreateBoard = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickBoardName.trim();
    if (!trimmed) return;
    createBoard(trimmed, "", COLORS[0]);
    toast.success(`Board "${trimmed}" created`);
    setQuickBoardName("");
  };

  return (
    <Layout title={isFriendView ? `${viewingFriendDashboard?.ownerName || "Friend"}'s Boards` : "Boards"}>
      <div className="max-w-[820px] mx-auto px-5 sm:px-8 py-8 space-y-5 select-none">
        {/* Clean Header */}
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="font-display-heading text-[28px] leading-[1.15] text-foreground">
              {isFriendView ? `${viewingFriendDashboard?.ownerName || "Friend"}'s Boards` : "Boards"}
            </h1>
            <p className="text-[12px] font-mono text-muted-foreground mt-1">
              {isFriendView
                ? `Read-only access to ${viewingFriendDashboard?.ownerName || "friend"}'s boards.`
                : boards.length === 0
                ? "Project boards and Kanban workflows."
                : `${boards.length} ${boards.length === 1 ? "board" : "boards"}`}
            </p>
          </div>
          {!isFriendView && (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-foreground text-[12px] font-medium transition-colors cursor-pointer shrink-0"
            >
              Options / Import
            </button>
          )}
        </div>

        {/* Inline Quick-Create Bar */}
        {!isFriendView && (
          <form onSubmit={handleQuickCreateBoard} className="dub-card px-4 py-3 flex items-center gap-2.5">
            <Plus className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.8} />
            <input
              type="text"
              value={quickBoardName}
              onChange={(e) => setQuickBoardName(e.target.value)}
              placeholder="Create a new board... (Press Enter)"
              className="flex-1 min-w-0 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground outline-none"
            />
            <button
              type="submit"
              disabled={!quickBoardName.trim()}
              className="h-7 px-3 rounded-[6px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0 disabled:opacity-30"
            >
              Create
            </button>
          </form>
        )}

        {/* Clean List Grid */}
        <div className="grid grid-cols-1 gap-3">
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
                    className="group relative dub-card p-4 sm:px-5 cursor-pointer hover:border-foreground/25 hover:bg-muted/25 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 overflow-hidden"
                  >
                    {/* Left: Title + description */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div
                        className="w-9 h-9 rounded-[8px] border border-border bg-muted/50 flex items-center justify-center font-mono text-[12px] font-medium shrink-0"
                        style={{ color: board.color || "#2563eb" }}
                      >
                        {initials}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="font-medium text-foreground text-[14px] truncate">
                          {board.name}
                        </h4>
                        <p className="text-[12px] text-muted-foreground truncate mt-0.5">
                          {board.description || "No description"}
                        </p>
                      </div>
                    </div>

                    {/* Middle: Stages */}
                    <div className="hidden md:flex items-center gap-1.5 shrink-0">
                      {boardCols.slice(0, 3).map(col => (
                        <span
                          key={col.id}
                          className="text-[11px] text-muted-foreground bg-muted/50 border border-border px-2 py-0.5 rounded-full"
                        >
                          {col.title}
                        </span>
                      ))}
                      {boardCols.length > 3 && (
                        <span className="text-[11px] font-mono text-muted-foreground">
                          +{boardCols.length - 3}
                        </span>
                      )}
                    </div>

                    {/* Right: Progress + Actions */}
                    <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0">
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-[3px] rounded-full bg-muted overflow-hidden hidden sm:block">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${completionPercentage}%`, backgroundColor: board.color || "#2563eb" }}
                          />
                        </div>
                        <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
                          {doneTasksCount}/{count} · {completionPercentage}%
                        </span>
                      </div>

                      {!isFriendView && (
                        <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingBoard(board);
                            }}
                            className="p-1.5 rounded-[6px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                            title="Edit board"
                          >
                            <Edit2 size={13} strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmBoard(board);
                            }}
                            className="p-1.5 rounded-[6px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                            title="Delete board"
                          >
                            <Trash2 size={13} strokeWidth={1.6} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {boards.length === 0 && (
                <div className="dub-card py-14 px-6 text-center space-y-1.5">
                  <p className="text-[14px] font-medium text-foreground">
                    {isFriendView ? `No boards for ${viewingFriendDashboard?.ownerName || "this user"}` : "No boards yet"}
                  </p>
                  <p className="text-[12px] text-muted-foreground max-w-sm mx-auto leading-relaxed">
                    {isFriendView
                      ? "This user has not created any project boards yet."
                      : "Type a board name above and press Enter, or use Options / Import to load a .txt outline."}
                  </p>
                </div>
              )}

              {/* No redundant dashed row needed with inline quick-create bar */}
            </>
          )}
        </div>
      </div>

      {/* Create Board Modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="w-[95%] sm:max-w-[460px] p-0 rounded-[12px] bg-card border border-border overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border text-left space-y-1">
            <DialogTitle className="text-[16px] font-medium text-foreground">New board</DialogTitle>
            <p className="text-[12px] text-muted-foreground">
              Set up a Kanban board with default columns or import a .txt outline.
            </p>
          </DialogHeader>

          <div className="px-6 py-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="create-name" className="text-[12px] font-medium text-foreground">Name</Label>
              <Input
                id="create-name"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleCreate()}
                placeholder="e.g. Q4 Roadmap"
                autoFocus
                className="bg-background border-border text-[13px] h-9 rounded-[8px]"
              />
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="create-desc" className="text-[12px] font-medium text-foreground">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Textarea
                id="create-desc"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                placeholder="What is this board for?"
                rows={2}
                className="bg-background border-border text-[13px] resize-none rounded-[8px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[12px] font-medium text-foreground">Accent color</Label>
              <div className="flex gap-2.5 flex-wrap items-center">
                {COLORS.map(c => {
                  const selected = newColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewColor(c)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        selected ? "scale-110 ring-2 ring-white/25" : "opacity-80 hover:opacity-100 hover:scale-105"
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {selected && <Check size={12} strokeWidth={2.5} className="text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Segmented Switcher */}
            <div className="flex p-0.5 bg-muted border border-border rounded-[8px] gap-0.5">
              <button
                type="button"
                onClick={() => setCreationMode("manual")}
                className={`flex-1 h-7 text-[12px] font-medium rounded-[6px] transition-colors cursor-pointer ${
                  creationMode === "manual"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Default stages
              </button>
              <button
                type="button"
                onClick={() => setCreationMode("import")}
                className={`flex-1 h-7 text-[12px] font-medium rounded-[6px] transition-colors cursor-pointer ${
                  creationMode === "import"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Import (.txt)
              </button>
            </div>

            {/* Tab Content */}
            {creationMode === "manual" ? (
              <p className="text-[12px] text-muted-foreground bg-muted/40 border border-border rounded-[8px] px-3.5 py-2.5 leading-relaxed">
                Starts with <span className="text-foreground font-medium">To Do</span>, <span className="text-foreground font-medium">In Progress</span>, and <span className="text-foreground font-medium">Done</span>. You can rename or add stages later.
              </p>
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
                      <pre className="text-[11px] font-mono bg-card border border-border p-3 rounded-[8px] overflow-x-auto text-foreground leading-relaxed">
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

          <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <DialogClose asChild>
              <button
                type="button"
                className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </DialogClose>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!newName.trim()}
              className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer disabled:opacity-40"
            >
              Create board
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Board Modal */}
      <Dialog open={!!editingBoard} onOpenChange={(open) => !open && setEditingBoard(null)}>
        <DialogContent className="w-[95%] sm:max-w-[420px] p-0 rounded-[12px] bg-card border border-border overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-4 border-b border-border text-left space-y-1">
            <DialogTitle className="text-[16px] font-medium text-foreground">Edit board</DialogTitle>
            <p className="text-[12px] text-muted-foreground">
              Update board name, description, and accent color.
            </p>
          </DialogHeader>

          <div className="px-6 py-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-name" className="text-[12px] font-medium text-foreground">Name</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleUpdate()}
                placeholder="e.g. Q4 Roadmap"
                autoFocus
                className="bg-background border-border text-[13px] h-9 rounded-[8px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-desc" className="text-[12px] font-medium text-foreground">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Textarea
                id="edit-desc"
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
                placeholder="What is this board for?"
                rows={2}
                className="bg-background border-border text-[13px] resize-none rounded-[8px]"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[12px] font-medium text-foreground">Accent color</Label>
              <div className="flex gap-2.5 flex-wrap items-center">
                {COLORS.map(c => {
                  const selected = editColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditColor(c)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        selected ? "scale-110 ring-2 ring-white/25" : "opacity-80 hover:opacity-100 hover:scale-105"
                      }`}
                      style={{ backgroundColor: c }}
                    >
                      {selected && <Check size={12} strokeWidth={2.5} className="text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingBoard(null)}
              className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpdate}
              disabled={!editName.trim()}
              className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer disabled:opacity-40"
            >
              Save changes
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deleteConfirmBoard} onOpenChange={(open) => !open && setDeleteConfirmBoard(null)}>
        <DialogContent className="w-[95%] sm:max-w-[400px] p-0 rounded-[12px] bg-card border border-border overflow-hidden">
          <DialogHeader className="px-6 pt-5 pb-3 text-left space-y-1">
            <DialogTitle className="text-[16px] font-medium text-foreground">Delete board?</DialogTitle>
            <p className="text-[12px] text-muted-foreground leading-relaxed">
              This will permanently delete <strong className="text-foreground font-medium">{deleteConfirmBoard?.name}</strong> and all of its columns and tasks.
            </p>
          </DialogHeader>

          <DialogFooter className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmBoard(null)}
              className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="h-8 px-4 rounded-[8px] bg-destructive hover:opacity-90 text-white text-[12px] font-medium transition-opacity cursor-pointer"
            >
              Delete board
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
