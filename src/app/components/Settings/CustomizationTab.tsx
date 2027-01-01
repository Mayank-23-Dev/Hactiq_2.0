// src/app/components/Settings/CustomizationTab.tsx
import React, { useMemo, useCallback } from "react";
import { useApp } from "../../store";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/app/components/ui/select";
import { Plus, Trash2, ChevronUp, ChevronDown } from "lucide-react";

const COLOR_DOT: Record<string, string> = {
  red: "bg-red-500",
  orange: "bg-orange-500",
  yellow: "bg-yellow-500",
  green: "bg-green-500",
  blue: "bg-blue-500",
  indigo: "bg-indigo-500",
  purple: "bg-purple-500",
  pink: "bg-pink-500",
  gray: "bg-gray-500",
};

const COLOR_OPTIONS = ["red", "orange", "yellow", "green", "blue", "indigo", "purple", "pink", "gray"];

export function CustomizationTab() {
  const { customConfig, updateCustomConfig } = useApp();

  const assigneesWithOrder = useMemo(() => {
    const raw = customConfig?.assignees || [];
    return raw.map((a, idx) => ({
      id: a.id,
      name: a.name,
      role: a.role || "",
      order: (a as any).order || idx + 1,
    }));
  }, [customConfig?.assignees]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          Customization
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Configure categories, priorities, board stages, and team members.
        </p>
      </div>

      <ConfigSection
        title="Categories"
        description="Assign goals into focused areas."
        items={customConfig.categories}
        onUpdate={(items) => updateCustomConfig({ categories: items })}
        renderItem={(item, onChange, onDelete) => (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={item.name}
              onChange={(e) => onChange({ ...item, name: e.target.value })}
              className="flex-1 min-w-0 h-8 px-2.5 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50"
            />
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] transition-colors shrink-0 cursor-pointer"
              title="Delete category"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        )}
        newItemFactory={() => ({
          id: `cat-${Date.now()}`,
          name: "New category",
          order: customConfig.categories.length + 1,
        })}
      />

      <ConfigSection
        title="Priorities"
        description="Labels and accent colors for urgency levels."
        items={customConfig.priorities}
        onUpdate={(items) => updateCustomConfig({ priorities: items })}
        renderItem={(item, onChange, onDelete) => (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={item.name}
              onChange={(e) => onChange({ ...item, name: e.target.value })}
              className="flex-1 min-w-0 h-8 px-2.5 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50"
            />
            <Select
              value={item.color}
              onValueChange={(val) => onChange({ ...item, color: val })}
            >
              <SelectTrigger className="w-[116px] h-8 bg-background dark:bg-background border border-border rounded-[8px] text-[12px] px-2.5 text-foreground focus:ring-0 focus:border-[#2563eb] shrink-0 shadow-none">
                <SelectValue placeholder="Color" />
              </SelectTrigger>
              <SelectContent>
                {COLOR_OPTIONS.map((c) => (
                  <SelectItem key={c} value={c}>
                    <span className="inline-flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${COLOR_DOT[c]}`} />
                      <span>{c.charAt(0).toUpperCase() + c.slice(1)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] transition-colors shrink-0 cursor-pointer"
              title="Delete priority"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        )}
        newItemFactory={() => ({
          id: `prio-${Date.now()}`,
          name: "New priority",
          color: "blue",
          order: customConfig.priorities.length + 1,
        })}
      />

      <ConfigSection
        title="Goal Board stages"
        description="Columns shown in your daily Goal Board."
        items={customConfig.boardStages}
        onUpdate={(items) => updateCustomConfig({ boardStages: items })}
        renderItem={(item, onChange, onDelete) => (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={item.name}
              onChange={(e) => onChange({ ...item, name: e.target.value })}
              className="flex-1 min-w-0 h-8 px-2.5 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50"
            />
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] transition-colors shrink-0 cursor-pointer"
              title="Delete stage"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        )}
        newItemFactory={() => {
          const name = "New stage";
          return {
            id: `stage-${Date.now()}`,
            name,
            order: customConfig.boardStages.length + 1,
          };
        }}
      />

      <ConfigSection
        title="Team members"
        description="People available for task assignment on boards."
        items={assigneesWithOrder}
        onUpdate={(items) =>
          updateCustomConfig({
            assignees: items.map((i) => ({
              id: i.id,
              name: i.name,
              role: i.role,
              order: i.order,
            })),
          })
        }
        renderItem={(item, onChange, onDelete) => (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={item.name}
              onChange={(e) => onChange({ ...item, name: e.target.value })}
              placeholder="Name"
              className="flex-1 min-w-0 h-8 px-2.5 bg-background border border-border rounded-[8px] text-[13px] text-foreground focus:outline-none focus:border-foreground/50"
            />
            <input
              value={item.role}
              onChange={(e) => onChange({ ...item, role: e.target.value })}
              placeholder="Role"
              className="w-32 sm:w-36 min-w-0 h-8 px-2.5 bg-background border border-border rounded-[8px] text-[12px] text-muted-foreground focus:outline-none focus:border-foreground/50"
            />
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-[6px] transition-colors shrink-0 cursor-pointer"
              title="Delete member"
            >
              <Trash2 size={13} strokeWidth={1.6} />
            </button>
          </div>
        )}
        newItemFactory={() => ({
          id: `M${Date.now().toString().slice(-3)}`,
          name: "New member",
          role: "Contributor",
          order: assigneesWithOrder.length + 1,
        })}
      />
    </div>
  );
}

function ConfigSection<T extends { id: string; order: number }>({
  title,
  description,
  items,
  onUpdate,
  renderItem,
  newItemFactory,
}: {
  title: string;
  description: string;
  items: T[];
  onUpdate: (items: T[]) => void;
  renderItem: (item: T, onChange: (item: T) => void, onDelete: () => void) => React.ReactNode;
  newItemFactory: () => T;
}) {
  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => a.order - b.order);
  }, [items]);

  const move = useCallback(
    (id: string, direction: "up" | "down") => {
      const idx = sortedItems.findIndex((x) => x.id === id);
      const nextIdx = direction === "up" ? idx - 1 : idx + 1;
      if (idx < 0 || nextIdx < 0 || nextIdx >= sortedItems.length) return;
      const copy = sortedItems.map((x) => ({ ...x }));
      const tmp = copy[idx].order;
      copy[idx].order = copy[nextIdx].order;
      copy[nextIdx].order = tmp;
      onUpdate(copy);
    },
    [sortedItems, onUpdate]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-[14px] font-medium text-foreground">{title}</h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => onUpdate([...items, newItemFactory()])}
          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[6px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors shrink-0 cursor-pointer"
        >
          <Plus size={12} strokeWidth={1.8} /> Add
        </button>
      </div>

      <div className="divide-y divide-border border-t border-b border-border">
        {sortedItems.length === 0 ? (
          <p className="py-4 text-[12px] text-muted-foreground">No items yet.</p>
        ) : (
          sortedItems.map((item, idx) => (
            <div key={item.id} className="py-2.5 flex items-center gap-2 min-w-0">
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => move(item.id, "up")}
                  disabled={idx === 0}
                  className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-25 cursor-pointer"
                  title="Move up"
                >
                  <ChevronUp size={13} strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() => move(item.id, "down")}
                  disabled={idx === sortedItems.length - 1}
                  className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-25 cursor-pointer"
                  title="Move down"
                >
                  <ChevronDown size={13} strokeWidth={1.6} />
                </button>
              </div>
              {renderItem(
                item,
                (updated) => onUpdate(items.map((x) => (x.id === item.id ? updated : x))),
                () => onUpdate(items.filter((x) => x.id !== item.id))
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
