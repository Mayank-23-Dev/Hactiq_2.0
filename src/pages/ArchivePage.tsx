import React, { useState } from "react";
import { Layout } from "../app/components/Layout";
import { useApp, Priority, Goal } from "../app/store";
import { Search, Trash2, CheckCircle, Bot, Sparkles, Network, Edit2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { decomposeGoal } from "../lib/groq";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EditGoalDialog } from "../app/components/goals/EditGoalDialog";
import { PriorityBadge } from "../app/components/goals/Shared";
import {
  PageContainer,
  PageHeader,
  UnderlineTabs,
  CleanEmptyState,
} from "../components/desktop/PageShell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function ArchivePage() {
  const { goals, deleteGoal, toggleGoal, addGoal, groqApiKey, aiFeaturesConfig, customConfig } = useApp();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDecomposing, setIsDecomposing] = useState<string | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);

  // Confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDesc, setConfirmDesc] = useState("");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredGoals = goals.filter(g => {
    const isArchived = g.status === "archived";
    const isDone = g.completed || g.status === "done";
    
    const matchesSearch = g.title.toLowerCase().includes(search.toLowerCase()) || (g.notes || "").toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "" || filterCategory === "all" ? true : g.category === filterCategory;
    const matchesPriority = filterPriority === "" || filterPriority === "all" ? true : g.priority === filterPriority;
    
    // Status filter
    let matchesStatus = true;
    if (filterStatus === "completed") {
      matchesStatus = isDone && !isArchived;
    } else if (filterStatus === "archived") {
      matchesStatus = isArchived;
    } else if (filterStatus === "pending") {
      matchesStatus = !isDone && !isArchived;
    }
    
    return matchesSearch && matchesCategory && matchesPriority && matchesStatus;
  });

  const totalPages = Math.ceil(filteredGoals.length / itemsPerPage);
  const currentGoals = filteredGoals.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSelectAll = () => {
    if (selectedIds.length === currentGoals.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(currentGoals.map(g => g.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const batchDelete = () => {
    if (selectedIds.length === 0) return;
    setConfirmTitle("Delete Goals");
    setConfirmDesc(`Are you sure you want to permanently delete the ${selectedIds.length} selected goals? This cannot be undone.`);
    setConfirmAction(() => () => {
      selectedIds.forEach(id => deleteGoal(id));
      setSelectedIds([]);
      toast.success("Batch delete successful");
    });
    setConfirmOpen(true);
  };

  const handleDecompose = async (goalId: string, title: string, category: string, priority: Priority) => {
    if (!groqApiKey) return toast.error("Groq API key required");
    setIsDecomposing(goalId);
    try {
      const subtasks = await decomposeGoal(title, groqApiKey);
      if (!Array.isArray(subtasks)) throw new Error("Invalid format from AI");
      
      const todayStr = format(new Date(), "yyyy-MM-dd");
      subtasks.forEach(t => {
        addGoal({
          title: `↳ ${t}`, // visual indicator
          category: category as any,
          priority,
          notes: `Subtask of: ${title}`,
          completed: false,
          date: todayStr,
          status: "todo"
        });
      });
      toast.success(`Generated ${subtasks.length} subtasks!`);
    } catch (e: any) {
      toast.error("Failed to decompose: " + e.message);
    } finally {
      setIsDecomposing(null);
    }
  };

  return (
    <Layout title="Archive">
      <PageContainer>
        <PageHeader
          title="Archive"
          badge={`${filteredGoals.length}`}
          actions={
            selectedIds.length > 0 ? (
              <button
                type="button"
                onClick={batchDelete}
                className="h-8 px-3 rounded-[8px] border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 text-destructive text-[12px] font-medium transition-colors cursor-pointer"
              >
                Delete selected ({selectedIds.length})
              </button>
            ) : undefined
          }
        />

        <UnderlineTabs
          tabs={[
            { id: "all", label: "All" },
            { id: "completed", label: "Completed" },
            { id: "pending", label: "Pending" },
            { id: "archived", label: "Archived" },
          ]}
          active={((filterStatus || "all") as "all" | "completed" | "pending" | "archived")}
          onChange={(next) => {
            setFilterStatus(next === "all" ? "" : next);
            setCurrentPage(1);
          }}
          rightSlot={
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={13} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                  placeholder="Search..."
                  className="h-8 pl-8 pr-2.5 w-40 sm:w-52 rounded-[8px] bg-card border border-border text-[12px] outline-none focus:border-[#2563eb] text-foreground"
                />
              </div>
              <Select value={filterCategory} onValueChange={(v) => { setFilterCategory(v); setCurrentPage(1); }}>
                <SelectTrigger className="h-8 text-[12px] w-[125px] rounded-[8px] border-border bg-card">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {customConfig.categories.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterPriority} onValueChange={(v) => { setFilterPriority(v); setCurrentPage(1); }}>
                <SelectTrigger className="h-8 text-[12px] w-[110px] rounded-[8px] border-border bg-card">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All priorities</SelectItem>
                  {customConfig.priorities.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />

        <div className="bg-card border border-border rounded-[12px] overflow-hidden flex flex-col">
          <div className="overflow-x-auto flex-1">
            <Table>
              <TableHeader className="bg-muted/40 sticky top-0 z-10">
                <TableRow className="hover:bg-transparent border-border">
                  <TableHead className="w-12">
                    <Checkbox 
                      checked={selectedIds.length === currentGoals.length && currentGoals.length > 0}
                      onCheckedChange={toggleSelectAll}
                    />
                  </TableHead>
                  <TableHead className="text-[12px] font-medium text-muted-foreground">Date</TableHead>
                  <TableHead className="text-[12px] font-medium text-muted-foreground">Goal</TableHead>
                  <TableHead className="text-[12px] font-medium text-muted-foreground">Category</TableHead>
                  <TableHead className="text-[12px] font-medium text-muted-foreground">Priority</TableHead>
                  <TableHead className="text-[12px] font-medium text-muted-foreground">Status</TableHead>
                  <TableHead className="text-right text-[12px] font-medium text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentGoals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="p-0">
                      <CleanEmptyState
                        icon={<Search className="w-4 h-4" />}
                        title="No goals found"
                        description="Try switching tabs or adjusting your search filters."
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  currentGoals.map(g => (
                    <TableRow key={g.id} className="group cursor-default">
                      <TableCell>
                        <Checkbox 
                          checked={selectedIds.includes(g.id)}
                          onCheckedChange={() => toggleSelect(g.id)}
                        />
                      </TableCell>
                      <TableCell className="text-muted-foreground whitespace-nowrap">{g.date}</TableCell>
                      <TableCell className="font-medium max-w-xs truncate" title={g.title}>{g.title}</TableCell>
                      <TableCell className="text-muted-foreground">{g.category}</TableCell>
                      <TableCell>
                        <PriorityBadge priorityId={g.priority} customConfig={customConfig} />
                      </TableCell>
                      <TableCell>
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${g.completed ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"}`}>
                          {g.completed ? "Completed" : "Pending"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                          {!g.completed && aiFeaturesConfig.goalDecomposition && (
                            <button 
                              onClick={() => handleDecompose(g.id, g.title, g.category, g.priority)}
                              disabled={isDecomposing === g.id}
                              className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-primary hover:bg-primary/10 rounded-md disabled:opacity-50 cursor-pointer"
                              title="Break down with AI"
                            >
                              {isDecomposing === g.id ? <Sparkles className="animate-spin" size={16} /> : <Network size={16} />}
                            </button>
                          )}
                          <button onClick={() => toggleGoal(g.id)} className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-primary hover:bg-primary/10 rounded-md cursor-pointer" title="Toggle Status">
                            <CheckCircle size={16} />
                          </button>
                          <button onClick={() => setEditingGoal(g)} className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-muted-foreground hover:bg-accent rounded-md cursor-pointer" title="Edit Goal">
                            <Edit2 size={16} />
                          </button>
                          <button onClick={() => deleteGoal(g.id)} className="w-10 h-10 md:w-8 md:h-8 flex items-center justify-center text-destructive hover:bg-destructive/10 rounded-md cursor-pointer" title="Delete Goal">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Controls */}
          <div className="border-t border-border p-4 flex items-center justify-between shrink-0 bg-card">
            <span className="text-sm text-muted-foreground">
              Showing {filteredGoals.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} to {Math.min(currentPage * itemsPerPage, filteredGoals.length)} of {filteredGoals.length} results
            </span>
            <div className="flex gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 border border-border rounded-md hover:bg-accent disabled:opacity-50 transition cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="p-1.5 border border-border rounded-md hover:bg-accent disabled:opacity-50 transition cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </PageContainer>
      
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
