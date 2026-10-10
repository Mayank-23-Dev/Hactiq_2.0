import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router";
import { 
  Eye, 
  Search, 
  Clock, 
  AlertCircle, 
  Copy, 
  Check, 
  ExternalLink, 
  CheckCircle2, 
  Calendar, 
  Tag, 
  CheckSquare, 
  Square, 
  Lock, 
  X, 
  Layers, 
  ArrowLeft,
  Sparkles,
  LayoutGrid
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { useApp, Board, Column, Task } from "../app/store";
import { PriorityBadge } from "../app/components/goals/Shared";

export default function PublicBoardViewPage() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const navigate = useNavigate();
  const { getPublicBoardView, customConfig } = useApp();

  const [loading, setLoading] = useState(true);
  const [boardData, setBoardData] = useState<{ board: Board; columns: Column[]; tasks: Task[] } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (!shareCode) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      try {
        const res = await getPublicBoardView(shareCode);
        setBoardData(res);
      } catch (e) {
        console.error("Error loading public board view:", e);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [shareCode, getPublicBoardView]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setLinkCopied(true);
    toast.success("Board link copied to clipboard!");
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const filteredTasks = useMemo(() => {
    if (!boardData) return [];
    return boardData.tasks.filter(t => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = t.title.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q);
      const matchesPriority = selectedPriority === "all" || t.priority === selectedPriority;
      return matchesSearch && matchesPriority;
    });
  }, [boardData, searchQuery, selectedPriority]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Loading Board View...</p>
        </div>
      </div>
    );
  }

  if (!boardData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
        <div className="max-w-md w-full p-8 rounded-3xl bg-card border border-border text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <Lock size={28} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-foreground">Board is Private or Not Found</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              This board does not exist or the owner has disabled public read-only sharing.
            </p>
          </div>
          <Button onClick={() => navigate("/")} className="w-full font-black rounded-xl h-11 cursor-pointer">
            Go to Hactiq Home
          </Button>
        </div>
      </div>
    );
  }

  const { board, columns } = boardData;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Read-Only Navigation Bar */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div 
            className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 shadow-xs"
            style={{ backgroundColor: `${board.color || "#6366f1"}25`, color: board.color || "#6366f1" }}
          >
            <LayoutGrid size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black text-foreground truncate tracking-tight">
                {board.name}
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                <Eye size={11} /> Read-Only View
              </span>
            </div>
            {board.description && (
              <p className="text-xs text-muted-foreground truncate max-w-lg">
                {board.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Owner Info Pill */}
          {board.ownerName && (
            <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-full bg-muted/60 border border-border text-xs text-muted-foreground">
              <span className="w-5 h-5 rounded-full bg-primary/20 text-primary text-[10px] flex items-center justify-center font-bold">
                {board.ownerAvatar || board.ownerName.slice(0, 2).toUpperCase()}
              </span>
              <span className="font-semibold">{board.ownerName}</span>
            </div>
          )}

          {/* Copy Link Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
            className="h-9 gap-1.5 text-xs font-bold rounded-xl border-border cursor-pointer"
          >
            {linkCopied ? (
              <>
                <Check size={13} className="text-emerald-500" /> Copied!
              </>
            ) : (
              <>
                <Copy size={13} /> Copy Link
              </>
            )}
          </Button>

          {/* Home / Signup CTA */}
          <Button
            size="sm"
            onClick={() => navigate("/")}
            className="h-9 text-xs font-black rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-sm"
          >
            Open Hactiq
          </Button>
        </div>
      </header>

      {/* Info Notice Banner */}
      <div className="bg-primary/5 border-b border-primary/10 px-4 sm:px-6 py-2 text-xs flex items-center justify-between text-muted-foreground">
        <span className="flex items-center gap-1.5 font-medium">
          <Lock size={12} className="text-primary" />
          This board is in <strong>No Collaboration (View-Only)</strong> mode. You can inspect cards and stages freely without signing in.
        </span>
        <span className="hidden sm:inline text-[11px] font-semibold text-primary">
          {columns.length} columns • {boardData.tasks.length} tasks
        </span>
      </div>

      {/* Filter & Search Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-border/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search cards on this board..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-muted/40 border border-border rounded-xl outline-none focus:border-primary text-foreground"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {["all", "high", "medium", "low"].map(p => (
            <button
              key={p}
              onClick={() => setSelectedPriority(p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition cursor-pointer ${
                selectedPriority === p 
                  ? "bg-primary text-primary-foreground" 
                  : "bg-muted/50 text-muted-foreground hover:text-foreground"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Kanban Board Columns Container */}
      <main className="flex-1 p-4 sm:p-6 overflow-x-auto [scrollbar-width:thin]">
        <div className="flex items-start gap-5 min-w-max pb-6">
          {columns.map(col => {
            const colTasks = filteredTasks.filter(t => t.columnId === col.id);

            return (
              <div 
                key={col.id} 
                className="w-72 sm:w-80 rounded-2xl bg-card border border-border flex flex-col max-h-[calc(100vh-210px)] overflow-hidden shadow-xs"
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-border flex items-center justify-between bg-muted/20">
                  <div className="flex items-center gap-2">
                    <span 
                      className="w-2.5 h-2.5 rounded-full" 
                      style={{ backgroundColor: board.color || "#6366f1" }} 
                    />
                    <h3 className="font-extrabold text-sm text-foreground tracking-tight">{col.title}</h3>
                  </div>
                  <span className="text-xs font-black text-muted-foreground bg-muted px-2 py-0.5 rounded-md border border-border">
                    {colTasks.length}
                  </span>
                </div>

                {/* Task Cards List */}
                <div className="flex-1 p-3 space-y-2.5 overflow-y-auto [scrollbar-width:thin]">
                  {colTasks.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground italic">
                      No cards in this column
                    </div>
                  ) : (
                    colTasks.map(task => {
                      const doneSubtasks = (task.subtasks || []).filter(s => s && s.done).length;
                      const totalSubtasks = (task.subtasks || []).length;

                      return (
                        <div
                          key={task.id}
                          onClick={() => setSelectedTask(task)}
                          className="p-3.5 rounded-xl bg-background border border-border/70 hover:border-primary/50 hover:shadow-md transition-all cursor-pointer space-y-2.5 group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-xs font-bold text-foreground group-hover:text-primary transition leading-snug">
                              {task.title}
                            </h4>
                            <PriorityBadge priorityId={task.priority as any} customConfig={customConfig} />
                          </div>

                          {task.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                              {task.description}
                            </p>
                          )}

                          {/* Checklist preview */}
                          {totalSubtasks > 0 && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-muted-foreground font-semibold">
                                <span className="flex items-center gap-1">
                                  <CheckSquare size={11} className="text-primary" /> Checklist
                                </span>
                                <span>{doneSubtasks} / {totalSubtasks}</span>
                              </div>
                              <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary rounded-full" 
                                  style={{ width: `${Math.round((doneSubtasks / totalSubtasks) * 100)}%` }} 
                                />
                              </div>
                            </div>
                          )}

                          {/* Task footer: due date & labels */}
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-border/40">
                            {task.dueDate ? (
                              <span className="flex items-center gap-1 font-semibold text-primary">
                                <Clock size={11} /> {task.dueDate}
                              </span>
                            ) : (
                              <span />
                            )}
                            <span className="text-[9px] uppercase font-bold text-muted-foreground/80">
                              View Details →
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* READ-ONLY TASK DETAILS MODAL */}
      <Dialog open={!!selectedTask} onOpenChange={(open) => !open && setSelectedTask(null)}>
        {selectedTask && (
          <DialogContent className="sm:max-w-md bg-card border border-border p-6 rounded-3xl space-y-4 shadow-2xl">
            <DialogHeader className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                  {columns.find(c => c.id === selectedTask.columnId)?.title || "Column"}
                </span>
                <PriorityBadge priorityId={selectedTask.priority as any} customConfig={customConfig} />
                {selectedTask.dueDate && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                    <Clock size={11} /> Due {selectedTask.dueDate}
                  </span>
                )}
              </div>
              <DialogTitle className="text-lg font-black text-foreground">
                {selectedTask.title}
              </DialogTitle>
            </DialogHeader>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Description</label>
              <div className="p-3 rounded-xl bg-background border border-border text-xs text-foreground/90 leading-relaxed max-h-40 overflow-y-auto">
                {selectedTask.description ? (
                  <p className="whitespace-pre-wrap">{selectedTask.description}</p>
                ) : (
                  <span className="text-muted-foreground italic">No description provided.</span>
                )}
              </div>
            </div>

            {/* Checklist */}
            {selectedTask.subtasks && selectedTask.subtasks.length > 0 && (
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Checklist ({selectedTask.subtasks.filter(s => s.done).length}/{selectedTask.subtasks.length})
                </label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {selectedTask.subtasks.map((s, i) => (
                    <div 
                      key={i} 
                      className="flex items-center gap-2 p-2 rounded-lg bg-background border border-border/50 text-xs"
                    >
                      {s.done ? (
                        <CheckCircle2 size={15} className="text-primary shrink-0" />
                      ) : (
                        <Square size={15} className="text-muted-foreground shrink-0" />
                      )}
                      <span className={s.done ? "line-through text-muted-foreground" : "text-foreground"}>
                        {s.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Notice Footer */}
            <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-[11px] text-muted-foreground flex items-center gap-2">
              <Lock size={14} className="text-primary shrink-0" />
              <span>Viewing in read-only mode. Task modifications and comments are disabled.</span>
            </div>

            <Button 
              onClick={() => setSelectedTask(null)} 
              className="w-full h-10 font-bold text-xs rounded-xl"
            >
              Close
            </Button>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
