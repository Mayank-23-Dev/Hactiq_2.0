// src/pages/QuickAddPage.tsx
// Frameless floating quick-capture window summoned via Ctrl+Shift+H (or Tray menu).
import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useApp } from "../app/store";
import { hideQuickAddWindow, isTauriDesktop } from "../lib/desktop";
import { format } from "date-fns";

export default function QuickAddPage() {
  const { addGoal, customConfig } = useApp();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();

    let unlisten: (() => void) | null = null;
    if (isTauriDesktop()) {
      import("@tauri-apps/api/event").then(({ listen }) => {
        listen("quick-add-focus", () => {
          setTitle("");
          setTimeout(() => inputRef.current?.focus(), 20);
        }).then((fn) => {
          unlisten = fn;
        });
      });
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hideQuickAddWindow();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (unlisten) unlisten();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const defaultCat = customConfig.categories[0]?.id || "Personal";
    addGoal({
      title: trimmed,
      category: defaultCat,
      priority,
      notes: "",
      completed: false,
      date: format(new Date(), "yyyy-MM-dd"),
      status: "todo",
    });

    if (isTauriDesktop()) {
      try {
        const { emit } = await import("@tauri-apps/api/event");
        await emit("quick-goal-created", { title: trimmed });
      } catch {}
    }

    setTitle("");
    await hideQuickAddWindow();
  };

  return (
    <div className="h-screen w-screen bg-card border border-border rounded-[12px] overflow-hidden flex flex-col justify-between select-none">
      <div
        data-tauri-drag-region
        className="h-8 px-3.5 border-b border-border flex items-center justify-between bg-sidebar shrink-0"
      >
        <span data-tauri-drag-region className="text-[11px] font-medium text-muted-foreground">
          Quick Add Goal · Today
        </span>
        <button
          type="button"
          onClick={() => hideQuickAddWindow()}
          className="text-muted-foreground hover:text-foreground cursor-pointer p-0.5 rounded"
          aria-label="Close quick add"
        >
          <X size={13} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 px-4 flex items-center gap-2.5">
        <Plus className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.8} />
        <input
          ref={inputRef}
          autoFocus
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Type a goal and press Enter..."
          className="flex-1 min-w-0 bg-transparent text-[14px] text-foreground placeholder:text-muted-foreground outline-none"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="h-7 px-2 rounded-[6px] border border-border bg-background text-[11px] text-foreground outline-none cursor-pointer"
        >
          {(customConfig.priorities.length > 0
            ? customConfig.priorities
            : [
                { id: "high", name: "High" },
                { id: "medium", name: "Medium" },
                { id: "low", name: "Low" },
              ]
          ).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={!title.trim()}
          className="h-7 px-3 rounded-[6px] bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-40 shrink-0"
        >
          Add
        </button>
      </form>

      <div className="h-6 px-4 flex items-center justify-between text-[10px] font-mono text-muted-foreground bg-muted/20 border-t border-border">
        <span>Enter to save</span>
        <span>Esc to dismiss · Ctrl+Shift+H</span>
      </div>
    </div>
  );
}
