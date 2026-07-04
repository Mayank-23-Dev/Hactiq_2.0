// src/app/components/settings/CustomizationTab.tsx
import React, { useMemo, useCallback } from "react";
import { useApp } from "../../store";
import { Label } from "@/app/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/app/components/ui/select";
import { 
  Plus, Trash2, ChevronUp, ChevronDown, Sliders, 
  ListChecks, Flag, Smile, Zap, Kanban, Users, Tag 
} from "lucide-react";

interface ConfigItem {
  id: string;
  name: string;
  order: number;
}

export function CustomizationTab() {
  const { customConfig, updateCustomConfig } = useApp();

  // Load existing assignees and labels or use initial configuration as fallbacks
  const configAssignees = useMemo(() => {
    return customConfig?.assignees || [
      { id: "AC", name: "Alex Carter", role: "UX Designer" },
      { id: "BK", name: "Billie King", role: "Frontend Dev" },
      { id: "CL", name: "Chris Lee", role: "Backend Dev" },
      { id: "DM", name: "Dani Miller", role: "Product Manager" },
      { id: "EW", name: "Eli Wong", role: "DevOps Eng" },
    ];
  }, [customConfig?.assignees]);

  const assigneesWithOrder = useMemo(() => {
    return configAssignees.map((a, idx) => ({
      id: a.id,
      name: a.name,
      role: a.role || "Team Member",
      order: (a as any).order || (idx + 1)
    }));
  }, [configAssignees]);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header Block */}
      <div className="flex flex-col gap-2 border-b border-border/30 pb-6">
        <h2 className="text-3xl font-black tracking-tight text-foreground flex items-center gap-2">
          <Sliders className="text-primary w-7 h-7" /> Customization Settings
        </h2>
        <p className="text-sm text-muted-foreground">
          Configure categories, priorities, moods, energy levels, stages, team assignees, and labels.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Column 1 */}
        <div className="space-y-8">
          <ConfigSection
            title="Goal Categories"
            description="Manage the categories you assign to your goals."
            icon={<ListChecks size={16} />}
            items={customConfig.categories}
            onUpdate={(items) => updateCustomConfig({ categories: items })}
            renderItem={(item, onChange, onDelete) => (
              <div className="flex gap-3 w-full items-center">
                <input
                  value={item.name}
                  onChange={(e) => onChange({ ...item, name: e.target.value })}
                  className="flex-grow h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors shrink-0 cursor-pointer" title="Delete Category">
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            newItemFactory={() => ({
              id: `cat-${Date.now()}`,
              name: "New Category",
              order: customConfig.categories.length + 1,
            })}
          />

          <ConfigSection
            title="Custom Moods"
            description="Define the moods you can select for your daily log."
            icon={<Smile size={16} />}
            items={customConfig.moods}
            onUpdate={(items) => updateCustomConfig({ moods: items })}
            renderItem={(item, onChange, onDelete) => (
              <div className="flex gap-3 w-full items-center">
                <input
                  value={item.name}
                  onChange={(e) => onChange({ ...item, name: e.target.value })}
                  className="flex-grow h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors shrink-0 cursor-pointer" title="Delete Mood">
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            newItemFactory={() => ({
              id: `mood-${Date.now()}`,
              name: "New Mood",
              order: customConfig.moods.length + 1,
            })}
          />

          <ConfigSection
            title="Team Members (Assignees)"
            description="Manage the project assignees and their roles."
            icon={<Users size={16} />}
            items={assigneesWithOrder}
            onUpdate={(items) => updateCustomConfig({ assignees: items.map(i => ({ id: i.id, name: i.name, role: i.role, order: i.order })) })}
            renderItem={(item, onChange, onDelete) => (
              <div className="flex flex-col sm:flex-row gap-3 w-full items-stretch sm:items-center min-w-0">
                <input
                  value={item.name}
                  onChange={(e) => onChange({ ...item, name: e.target.value })}
                  placeholder="Full Name"
                  className="flex-1 min-w-0 h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all font-semibold"
                />
                <input
                  value={item.role}
                  onChange={(e) => onChange({ ...item, role: e.target.value })}
                  placeholder="Role (e.g. Designer)"
                  className="flex-1 min-w-0 h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-muted-foreground"
                />
                <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer shrink-0" title="Delete Member">
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            newItemFactory={() => {
              const code = `M${Date.now().toString().slice(-2)}`;
              return {
                id: code,
                name: "New Member",
                role: "Contributor",
                order: assigneesWithOrder.length + 1,
              };
            }}
          />

          <ConfigSection
            title="Kanban Board Stages"
            description="Define columns for your Kanban Board."
            icon={<Kanban size={16} />}
            items={customConfig.boardStages}
            onUpdate={(items) => updateCustomConfig({ boardStages: items })}
            renderItem={(item, onChange, onDelete) => (
              <div className="flex gap-3 w-full items-center">
                <input
                  value={item.name}
                  onChange={(e) => onChange({ ...item, name: e.target.value })}
                  className="flex-grow h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors shrink-0 cursor-pointer" title="Delete Stage">
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            newItemFactory={() => {
              const name = "New Stage";
              return {
                id: name.toLowerCase().replace(/\s+/g, "-"),
                name,
                order: customConfig.boardStages.length + 1,
              };
            }}
          />
        </div>

        {/* Column 2 */}
        <div className="space-y-8">
          <ConfigSection
            title="Priority Levels"
            description="Customize priority labels and their associated colors."
            icon={<Flag size={16} />}
            items={customConfig.priorities}
            onUpdate={(items) => updateCustomConfig({ priorities: items })}
            renderItem={(item, onChange, onDelete) => {
              const colorMap: Record<string, string> = { 
                red: "bg-red-500", orange: "bg-orange-500", yellow: "bg-yellow-500", 
                green: "bg-green-500", blue: "bg-blue-500", indigo: "bg-indigo-500", 
                purple: "bg-purple-500", pink: "bg-pink-500", gray: "bg-gray-500" 
              };
              return (
                <div className="flex flex-col sm:flex-row gap-3 w-full items-stretch sm:items-center min-w-0">
                  <input
                    value={item.name}
                    onChange={(e) => onChange({ ...item, name: e.target.value })}
                    className="flex-grow min-w-0 h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                  />
                  <div className="flex items-center gap-2 justify-between sm:justify-start shrink-0">
                    <div className="flex items-center gap-2 bg-background border border-border p-1 rounded-xl">
                      <div className={`w-3.5 h-3.5 rounded-full shrink-0 ml-1.5 ${colorMap[item.color] || "bg-muted"}`} />
                      <Select
                        value={item.color}
                        onValueChange={(val) => onChange({ ...item, color: val })}
                      >
                        <SelectTrigger className="w-24 h-8 bg-transparent border-0 text-xs text-foreground focus:ring-0">
                          <SelectValue placeholder="Color" />
                        </SelectTrigger>
                        <SelectContent>
                          {["red", "orange", "yellow", "green", "blue", "indigo", "purple", "pink", "gray"].map((c) => (
                            <SelectItem key={c} value={c}>
                              {c.charAt(0).toUpperCase() + c.slice(1)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer shrink-0" title="Delete Priority">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            }}
            newItemFactory={() => ({
              id: `prio-${Date.now()}`,
              name: "New Priority",
              color: "blue",
              order: customConfig.priorities.length + 1,
            })}
          />

          <ConfigSection
            title="Energy Levels"
            description="Define the energy level options for your daily log."
            icon={<Zap size={16} />}
            items={customConfig.energies}
            onUpdate={(items) => updateCustomConfig({ energies: items })}
            renderItem={(item, onChange, onDelete) => (
              <div className="flex gap-3 w-full items-center">
                <input
                  value={item.name}
                  onChange={(e) => onChange({ ...item, name: e.target.value })}
                  className="flex-grow h-10 px-3.5 bg-background border border-border rounded-xl text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button onClick={onDelete} className="p-2.5 text-destructive hover:bg-destructive/10 rounded-xl transition-colors shrink-0 cursor-pointer" title="Delete Energy Level">
                  <Trash2 size={16} />
                </button>
              </div>
            )}
            newItemFactory={() => ({
              id: `energy-${Date.now()}`,
              name: "New Energy",
              order: customConfig.energies.length + 1,
            })}
          />


        </div>
      </div>

      {/* Persona Templates (Span Full Width below the grid) */}
      <div className="space-y-4 pt-8 border-t border-border/30">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-xl shrink-0"><Users size={20} /></div>
          <div>
            <h3 className="text-xl font-bold text-foreground">Persona Templates</h3>
            <p className="text-sm text-muted-foreground">
              Manage quick-start templates for different user personas.
            </p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {customConfig.personaTemplates.map((t) => (
            <div key={t.id} className="p-5 border border-border rounded-2xl bg-card/60 backdrop-blur-md space-y-4 relative group hover:border-border/80 transition duration-200">
              <div className="flex justify-between items-start">
                <input
                  value={t.name}
                  onChange={(e) => {
                    const newList = customConfig.personaTemplates.map((x) =>
                      x.id === t.id ? { ...x, name: e.target.value } : x
                    );
                    updateCustomConfig({ personaTemplates: newList });
                  }}
                  className="font-bold bg-transparent border-none outline-none focus:ring-0 p-0 text-foreground text-base focus:border-b focus:border-primary/45 w-4/5"
                />
                <button
                  onClick={() => {
                    const newList = customConfig.personaTemplates.filter((x) => x.id !== t.id);
                    updateCustomConfig({ personaTemplates: newList });
                  }}
                  className="h-8 w-8 flex items-center justify-center text-destructive hover:bg-destructive/10 rounded-lg md:opacity-0 md:group-hover:opacity-100 transition cursor-pointer"
                  title="Delete Persona"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase font-bold text-muted-foreground">Category</Label>
                  <Select
                    value={t.defaultCategoryId || "none"}
                    onValueChange={(val) => {
                      const newList = customConfig.personaTemplates.map((x) =>
                        x.id === t.id ? { ...x, defaultCategoryId: val === "none" ? "" : val } : x
                      );
                      updateCustomConfig({ personaTemplates: newList });
                    }}
                  >
                    <SelectTrigger className="w-full h-8 text-[10px] px-2 bg-background border-border rounded-lg text-foreground focus:border-primary">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {customConfig.categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] uppercase font-bold text-muted-foreground">Priority</Label>
                  <Select
                    value={t.defaultPriorityId || "none"}
                    onValueChange={(val) => {
                      const newList = customConfig.personaTemplates.map((x) =>
                        x.id === t.id ? { ...x, defaultPriorityId: val === "none" ? "" : val } : x
                      );
                      updateCustomConfig({ personaTemplates: newList });
                    }}
                  >
                    <SelectTrigger className="w-full h-8 text-[10px] px-2 bg-background border-border rounded-lg text-foreground focus:border-primary">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {customConfig.priorities.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] uppercase font-bold text-muted-foreground">Sample Goal</Label>
                <input
                  value={t.sampleGoalTitle || ""}
                  onChange={(e) => {
                    const newList = customConfig.personaTemplates.map((x) =>
                      x.id === t.id ? { ...x, sampleGoalTitle: e.target.value } : x
                    );
                    updateCustomConfig({ personaTemplates: newList });
                  }}
                  placeholder="e.g. Do a workout"
                  className="w-full text-xs h-8 px-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          ))}
          <button
            onClick={() => {
              const newItem = {
                id: `persona-${Date.now()}`,
                name: "New Persona",
                defaultCategoryId: "",
                defaultPriorityId: "",
                sampleGoalTitle: "",
              };
              updateCustomConfig({ personaTemplates: [...customConfig.personaTemplates, newItem] });
            }}
            className="h-full min-h-[160px] border border-dashed border-border py-8 text-muted-foreground flex flex-col items-center justify-center gap-2 hover:bg-card hover:text-foreground rounded-2xl transition duration-150 cursor-pointer"
          >
            <Plus size={20} />
            <span className="text-xs font-semibold">Add Persona Template</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfigSection<T extends { id: string; order: number }>({
  title,
  description,
  icon,
  items,
  onUpdate,
  renderItem,
  newItemFactory,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  items: T[];
  onUpdate: (items: T[]) => void;
  renderItem: (item: T, onChange: (item: T) => void, onDelete: () => void) => React.ReactNode;
  newItemFactory: () => T;
}) {
  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => a.order - b.order);
  }, [items]);

  const move = useCallback((id: string, direction: "up" | "down") => {
    const idx = sortedItems.findIndex((x) => x.id === id);
    if (direction === "up" && idx > 0) {
      const newItems = [...sortedItems];
      const temp = newItems[idx].order;
      newItems[idx].order = newItems[idx - 1].order;
      newItems[idx - 1].order = temp;
      onUpdate(newItems);
    } else if (direction === "down" && idx < sortedItems.length - 1) {
      const newItems = [...sortedItems];
      const temp = newItems[idx].order;
      newItems[idx].order = newItems[idx + 1].order;
      newItems[idx + 1].order = temp;
      onUpdate(newItems);
    }
  }, [sortedItems, onUpdate]);

  return (
    <div className="bg-card/50 border border-border/80 backdrop-blur-md p-6 rounded-2xl shadow-sm hover:border-border transition duration-200 space-y-5">
      <div className="flex items-start gap-3 border-b border-border/30 pb-3">
        {icon && <div className="p-2 bg-primary/10 text-primary rounded-xl shrink-0 mt-0.5">{icon}</div>}
        <div>
          <h4 className="text-base font-bold text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      
      <div className="space-y-3.5">
        {sortedItems.map((item, idx) => (
          <div key={item.id} className="flex items-center gap-2 group w-full min-w-0">
            <div className="flex flex-col gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition shrink-0">
              <button
                onClick={() => move(item.id, "up")}
                disabled={idx === 0}
                className="h-6 w-6 p-0 flex items-center justify-center hover:bg-input-background text-gray-400 disabled:opacity-30 rounded-lg cursor-pointer transition"
                title="Move Up"
              >
                <ChevronUp size={14} />
              </button>
              <button
                onClick={() => move(item.id, "down")}
                disabled={idx === sortedItems.length - 1}
                className="h-6 w-6 p-0 flex items-center justify-center hover:bg-input-background text-gray-400 disabled:opacity-30 rounded-lg cursor-pointer transition"
                title="Move Down"
              >
                <ChevronDown size={14} />
              </button>
            </div>
            {renderItem(
              item,
              (updated) => onUpdate(items.map((x) => (x.id === item.id ? updated : x))),
              () => onUpdate(items.filter((x) => x.id !== item.id))
            )}
          </div>
        ))}
        <button
          onClick={() => onUpdate([...items, newItemFactory()])}
          className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 font-bold border border-dashed border-primary/20 hover:border-primary/50 bg-primary/5 px-3 py-2 rounded-xl transition cursor-pointer w-fit ml-8 mt-2"
        >
          <Plus size={14} /> Add New
        </button>
      </div>
    </div>
  );
}
