// src/pages/ChecklistsPage.tsx
import React, { useState } from "react";
import { Layout } from "../app/components/Layout";
import { useApp, Checklist, ChecklistItem, getLocalDateString } from "../app/store";
import { Plus, Trash2, Edit2, Calendar, X, CheckCircle, Circle, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PageContainer,
  PageHeader,
  RowList,
  CleanEmptyState,
} from "../components/desktop/PageShell";

export function ChecklistsPage() {
  const { checklists, addChecklist, updateChecklist, deleteChecklist } = useApp();

  const [selectedChecklist, setSelectedChecklist] = useState<Checklist | null>(null);
  const [showCreateEditModal, setShowCreateEditModal] = useState(false);
  const [editingChecklist, setEditingChecklist] = useState<Checklist | null>(null);

  // Confirmation state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDesc, setConfirmDesc] = useState("");
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);

  // Form Fields State
  const [title, setTitle] = useState("");
  const [quickChecklistTitle, setQuickChecklistTitle] = useState("");
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [newQuickItemText, setNewQuickItemText] = useState("");

  const handleQuickCreateChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickChecklistTitle.trim();
    if (!trimmed) return;
    addChecklist({
      title: trimmed,
      dueDate: getLocalDateString(),
      assignee: "",
      items: [],
    });
    setQuickChecklistTitle("");
    toast.success("Checklist created");
  };

  const handleOpenCreateModal = () => {
    setEditingChecklist(null);
    setTitle("");
    setItems([{ id: `item_${Date.now()}_0`, text: "", done: false }]);
    setShowCreateEditModal(true);
  };

  const handleOpenEditModal = (checklist: Checklist) => {
    setEditingChecklist(checklist);
    setTitle(checklist.title);
    setItems(checklist.items || []);
    setSelectedChecklist(null); // Close the detail modal first
    setShowCreateEditModal(true);
  };

  const handleSave = () => {
    if (!title.trim()) {
      toast.error("Please provide a checklist title.");
      return;
    }

    const cleanedItems = items.filter(item => item.text.trim() !== "");
    
    // Automatically set/fetch today's date YYYY-MM-DD
    const autoDate = editingChecklist?.dueDate || getLocalDateString();

    if (editingChecklist) {
      updateChecklist(editingChecklist.id, {
        title: title.trim(),
        dueDate: autoDate,
        assignee: "",
        items: cleanedItems
      });
      toast.success("Checklist updated!");
    } else {
      addChecklist({
        title: title.trim(),
        dueDate: autoDate,
        assignee: "",
        items: cleanedItems
      });
      toast.success("Checklist created!");
    }

    setShowCreateEditModal(false);
  };

  const handleDeleteChecklist = (id: string, name: string) => {
    setConfirmTitle("Delete Checklist");
    setConfirmDesc(`Are you sure you want to delete "${name}" permanently? This action cannot be undone.`);
    setConfirmAction(() => () => {
      deleteChecklist(id);
      setSelectedChecklist(null);
      toast.success("Checklist deleted!");
    });
    setConfirmOpen(true);
  };

  const handleAddItem = () => {
    const newItem: ChecklistItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: "",
      done: false
    };
    setItems(prev => [...prev, newItem]);
  };

  const handleUpdateItemText = (itemId: string, text: string) => {
    setItems(prev => prev.map(item => item.id === itemId ? { ...item, text } : item));
  };

  const handleToggleItemDone = (itemId: string) => {
    setItems(prev => prev.map(item => item.id === itemId ? { ...item, done: !item.done } : item));
  };

  const handleDeleteItem = (itemId: string) => {
    setItems(prev => prev.filter(item => item.id !== itemId));
  };

  const handleAddQuickItem = (checklist: Checklist) => {
    if (!newQuickItemText.trim()) return;
    const newItem: ChecklistItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: newQuickItemText.trim(),
      done: false
    };
    updateChecklist(checklist.id, {
      items: [...(checklist.items || []), newItem]
    });
    setNewQuickItemText("");
    toast.success("Item added!");
  };

  return (
    <Layout title="Checklists">
      <PageContainer>
        <PageHeader
          title="Checklists"
          subtitle="Reusable lists for routines, launches, and recurring steps."
          badge={checklists.length > 0 ? `${checklists.length}` : undefined}
        />

        {/* Inline Quick-Create Bar */}
        <form onSubmit={handleQuickCreateChecklist} className="dub-card px-4 py-3 flex items-center gap-2.5">
          <Plus className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.8} />
          <input
            type="text"
            value={quickChecklistTitle}
            onChange={(e) => setQuickChecklistTitle(e.target.value)}
            placeholder="Create a new checklist... (Press Enter)"
            className="flex-1 min-w-0 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground outline-none"
          />
          <button
            type="submit"
            disabled={!quickChecklistTitle.trim()}
            className="h-7 px-3 rounded-[6px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer shrink-0 disabled:opacity-30"
          >
            Create
          </button>
        </form>

        {/* Clean Divided Checklist List */}
        {checklists.length === 0 ? (
          <div className="dub-card py-14 px-6 text-center space-y-1.5">
            <p className="text-[14px] font-medium text-foreground">No checklists yet</p>
            <p className="text-[12px] text-muted-foreground max-w-sm mx-auto leading-relaxed">
              Type a name above and press <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-[11px] text-foreground">Enter</kbd> to start a packing list, routine, or launch checklist.
            </p>
          </div>
        ) : (
          <RowList>
            {checklists.map((checklist) => {
              const completedCount = (checklist.items || []).filter((item) => item.done).length;
              const totalCount = (checklist.items || []).length;
              const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
              const formattedDate = new Date(checklist.dueDate).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });

              return (
                <button
                  key={checklist.id}
                  type="button"
                  onClick={() => setSelectedChecklist(checklist)}
                  className="w-full px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/30 transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[13px] font-medium text-foreground truncate">
                      {checklist.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      {formattedDate}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="w-24 h-[3px] rounded-full bg-muted overflow-hidden hidden sm:block">
                      <div
                        className="h-full bg-[#2563eb] rounded-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums w-10 text-right">
                      {completedCount}/{totalCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </RowList>
        )}
      </PageContainer>

      {/* CREATE/EDIT CHECKLIST MODAL */}
      <Dialog open={showCreateEditModal} onOpenChange={setShowCreateEditModal}>
        <DialogContent className="sm:max-w-[460px] bg-card border-border rounded-[12px] max-h-[85vh] flex flex-col p-0 overflow-hidden">
          <DialogHeader className="shrink-0 px-6 pt-5 pb-4 border-b border-border text-left">
            <DialogTitle className="text-[16px] font-medium text-foreground">
              {editingChecklist ? "Edit checklist" : "New checklist"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 px-6 space-y-4 [scrollbar-width:thin]">
            {/* Title Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Title</label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Trip Packing"
                className="bg-muted/30 border-border text-foreground font-semibold h-10 rounded-xl !pl-4 !pr-4"
                required
              />
            </div>

            {/* Checklist Items list */}
            <div className="space-y-3 pt-2">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Checklist Items</label>
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleItemDone(item.id)}
                      className="text-primary shrink-0 hover:scale-105 transition cursor-pointer"
                    >
                      {item.done ? <CheckCircle size={20} className="fill-primary/10" /> : <Circle size={20} />}
                    </button>
                    <Input
                      value={item.text}
                      onChange={e => handleUpdateItemText(item.id, e.target.value)}
                      placeholder={`Item #${idx + 1}`}
                      className="flex-1 bg-muted/20 border-border/80 h-9 rounded-xl font-medium !pl-4 !pr-4"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleAddItem}
                className="w-full border-dashed border-border hover:border-primary/50 text-xs gap-1.5 h-9 rounded-xl font-semibold"
              >
                <Plus size={14} /> Add Item
              </Button>
            </div>
          </div>

          <DialogFooter className="shrink-0 px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateEditModal(false)}
              className="h-8 px-3.5 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!title.trim()}
              className="h-8 px-4 rounded-[8px] bg-foreground hover:opacity-90 text-background text-[12px] font-medium transition-opacity cursor-pointer disabled:opacity-40"
            >
              {editingChecklist ? "Save changes" : "Create checklist"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CHECKLIST DETAIL VIEW MODAL */}
      <Dialog open={!!selectedChecklist} onOpenChange={(open) => { if (!open) setSelectedChecklist(null); }}>
        {selectedChecklist && (() => {
          const latestChecklist = checklists.find(c => c.id === selectedChecklist.id);
          if (!latestChecklist) return null;

          const completedCount = (latestChecklist.items || []).filter(item => item.done).length;
          const totalCount = (latestChecklist.items || []).length;
          const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
          const formattedDate = new Date(latestChecklist.dueDate).toLocaleDateString(undefined, { 
            month: 'short', day: 'numeric', year: 'numeric' 
          });

          const handleToggleDetailItem = (itemId: string) => {
            const updatedItems = latestChecklist.items.map(item =>
              item.id === itemId ? { ...item, done: !item.done } : item
            );
            updateChecklist(latestChecklist.id, { items: updatedItems });
          };

          return (
            <DialogContent className="sm:max-w-[480px] bg-card border-border max-h-[85vh] flex flex-col p-6 overflow-hidden">
              <DialogHeader className="shrink-0 pb-4 border-b border-border">
                <div className="space-y-1">
                  <DialogTitle className="text-lg font-black text-foreground leading-snug break-words">
                    {latestChecklist.title}
                  </DialogTitle>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-semibold uppercase tracking-wider pt-1 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar size={11} className="text-primary" /> Logged {formattedDate}
                    </span>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto py-4 px-3 space-y-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {/* Progress Card */}
                <div className="bg-muted/10 border border-border/40 p-4 rounded-xl space-y-2">
                  <div className="flex justify-between items-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                    <span>Completion Progress</span>
                    <span>{completedCount}/{totalCount} Completed</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[9px] text-muted-foreground text-right font-semibold uppercase tracking-wider">{progressPercent}% complete</p>
                </div>

                {/* Items List */}
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Items</h4>
                  {(latestChecklist.items || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic py-2">No items in this checklist.</p>
                  ) : (
                    <div className="space-y-2">
                      {latestChecklist.items.map(item => (
                        <div
                          key={item.id}
                          onClick={() => handleToggleDetailItem(item.id)}
                          className="flex items-start gap-3 p-3 bg-muted/20 hover:bg-muted/30 rounded-xl border border-border/40 transition cursor-pointer"
                        >
                          <div className="mt-0.5 text-primary shrink-0">
                            {item.done ? <CheckCircle size={18} className="fill-primary/10" /> : <Circle size={18} />}
                          </div>
                          <span className={`text-xs text-foreground font-semibold break-words leading-relaxed ${item.done ? "line-through opacity-40 text-muted-foreground" : ""}`}>
                            {item.text || <span className="text-muted-foreground italic">(No text)</span>}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Add Inline Input */}
                <div className="pt-2 border-t border-border/30">
                  <div className="flex items-center gap-2">
                    <Input
                      value={newQuickItemText}
                      onChange={e => setNewQuickItemText(e.target.value)}
                      placeholder="Add item quickly..."
                      className="flex-1 bg-muted/30 border-border h-9 rounded-xl text-xs font-medium !pl-4 !pr-4"
                      onKeyDown={e => {
                        if (e.key === "Enter") handleAddQuickItem(latestChecklist);
                      }}
                    />
                    <Button 
                      onClick={() => handleAddQuickItem(latestChecklist)}
                      className="bg-primary hover:bg-primary/95 text-[10px] font-bold uppercase tracking-wider px-3 h-9 rounded-xl shrink-0"
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              <DialogFooter className="shrink-0 pt-4 border-t border-border flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => handleDeleteChecklist(latestChecklist.id, latestChecklist.title)}
                  className="flex-1 text-xs gap-1.5 h-10 rounded-xl font-bold text-destructive hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
                >
                  <Trash2 size={14} /> Delete Checklist
                </Button>
                <Button
                  onClick={() => handleOpenEditModal(latestChecklist)}
                  className="flex-1 text-xs gap-1.5 h-10 rounded-xl font-black bg-primary hover:bg-primary/90 text-primary-foreground transition-all cursor-pointer"
                >
                  <Edit2 size={14} /> Edit Checklist
                </Button>
              </DialogFooter>
            </DialogContent>
          );
        })()}
      </Dialog>

      {/* GLOBAL CONFIRMATION DIALOG */}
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
