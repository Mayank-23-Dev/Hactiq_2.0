// src/pages/ChecklistsPage.tsx
import React, { useState } from "react";
import { Layout } from "../app/components/Layout";
import { useApp, Checklist, ChecklistItem, getLocalDateString } from "../app/store";
import { Plus, Trash2, Edit2, Calendar, X, CheckCircle, Circle, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [newQuickItemText, setNewQuickItemText] = useState("");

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
      <div className="p-8 max-w-7xl mx-auto space-y-6">
        
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border/40 pb-6">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-extrabold text-foreground flex items-center gap-2.5">
              <ListChecks className="w-8 h-8 text-primary" />
              Checklists
            </h1>
            <p className="text-sm text-muted-foreground">Keep track of packing guides, project tasks, and logs.</p>
          </div>
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-lg shadow-xs transition cursor-pointer"
          >
            <Plus size={16} /> New Checklist
          </button>
        </div>

        {/* Checklists Cards Grid */}
        {checklists.length === 0 ? (
          <div className="text-center py-20 bg-card border border-border/60 rounded-2xl p-8 max-w-xl mx-auto shadow-xs">
            <ListChecks size={48} className="mx-auto text-muted-foreground opacity-45 mb-4 animate-pulse" />
            <h3 className="text-base font-bold text-foreground mb-1">No active checklists</h3>
            <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
              Create a checklist to organize your travel essentials, packing guidelines, or project tasks.
            </p>
            <Button onClick={handleOpenCreateModal} className="bg-primary hover:bg-primary/95 text-xs font-bold px-4 py-2">
              <Plus size={15} className="mr-1" /> Create Checklist
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {checklists.map(checklist => {
              const completedCount = (checklist.items || []).filter(item => item.done).length;
              const totalCount = (checklist.items || []).length;
              const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
              const formattedDate = new Date(checklist.dueDate).toLocaleDateString(undefined, { 
                month: 'short', day: 'numeric', year: 'numeric' 
              });

              return (
                <div
                  key={checklist.id}
                  onClick={() => setSelectedChecklist(checklist)}
                  className="group relative bg-card border border-border hover:border-primary/30 rounded-2xl p-6 cursor-pointer hover:shadow-[0_12px_24px_rgba(99,102,241,0.06)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[220px]"
                >
                  <div className="space-y-4 flex-grow flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-foreground leading-snug break-words group-hover:text-primary transition-colors">
                          {checklist.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                        <Calendar size={11} className="text-primary shrink-0" />
                        <span>Logged {formattedDate}</span>
                      </div>
                    </div>

                    {/* Compact Item Previews */}
                    <div className="space-y-1.5 pt-3 border-t border-border/40 flex-grow">
                      {(checklist.items || []).slice(0, 3).map(item => (
                        <div key={item.id} className="flex items-center gap-2 text-xs text-muted-foreground/90">
                          {item.done ? (
                            <CheckCircle size={12} className="text-primary shrink-0" />
                          ) : (
                            <Circle size={12} className="text-muted-foreground/60 shrink-0" />
                          )}
                          <span className={`truncate ${item.done ? "line-through opacity-50 text-muted-foreground/50" : ""}`}>
                            {item.text || "(empty)"}
                          </span>
                        </div>
                      ))}
                      {(checklist.items || []).length > 3 && (
                        <div className="text-[10px] text-muted-foreground/50 italic pl-5">
                          + {(checklist.items || []).length - 3} more items
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progress section */}
                  <div className="space-y-2 mt-4 pt-3 border-t border-border/30 shrink-0">
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[9px] text-muted-foreground font-semibold uppercase tracking-wider">
                      <span>{progressPercent}% Complete</span>
                      <span>{completedCount}/{totalCount} Done</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE/EDIT CHECKLIST MODAL */}
      <Dialog open={showCreateEditModal} onOpenChange={setShowCreateEditModal}>
        <DialogContent className="sm:max-w-[480px] bg-card border-border max-h-[85vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader className="shrink-0 pb-4 border-b border-border">
            <DialogTitle className="text-lg font-black text-foreground">
              {editingChecklist ? "Edit Checklist" : "Create New Checklist"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-4 px-3 space-y-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {/* Title Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Title</label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Bhopal Trip Packing"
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

          <DialogFooter className="shrink-0 pt-4 border-t border-border flex gap-2">
            <Button
              variant="outline"
              onClick={() => setShowCreateEditModal(false)}
              className="flex-1 rounded-xl h-10 font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!title.trim()}
              className="flex-grow bg-primary hover:bg-primary/95 text-primary-foreground font-black rounded-xl h-10"
            >
              {editingChecklist ? "Save Changes" : "Create Checklist"}
            </Button>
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
