// src/app/components/Settings/AccountTab.tsx
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../store";

export function AccountTab() {
  const { boards, columns, tasks, goals, streakGoals, checklists } = useApp();

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      boards,
      columns,
      tasks,
      goals,
      streakGoals,
      checklists,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hactiq-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Workspace exported as JSON");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          Data &amp; Privacy
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Export your workspace data or manage account removal.
        </p>
      </div>

      <div className="divide-y divide-border border-t border-b border-border">
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-medium text-foreground">Export workspace data</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Download all boards, tasks, goals, habits, and checklists as JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[13px] font-medium text-foreground transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <Download size={13} />
            Export JSON
          </button>
        </div>

        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-medium text-destructive">Delete account</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Permanently remove your profile and all synced data. This cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => toast.error("Account deletion requires email confirmation.")}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 text-[13px] font-medium text-destructive transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <Trash2 size={13} />
            Delete account
          </button>
        </div>
      </div>
    </div>
  );
}
