// src/app/components/Settings/AppearanceTab.tsx
import { useState, useEffect } from "react";
import { useApp } from "../../store";
import { Switch } from "@/app/components/ui/switch";
import { Sun, Moon, Monitor } from "lucide-react";
import { toast } from "sonner";
import {
  isTauriDesktop,
  getAutostartEnabled,
  setAutostartEnabled,
  setMinimizeToTray,
} from "../../../lib/desktop";

export function AppearanceTab() {
  const { theme, setTheme } = useApp();
  const [compact, setCompact] = useState(
    () => localStorage.getItem("hactiq_compact_mode") === "true"
  );
  const [launchSplash, setLaunchSplash] = useState(
    () => localStorage.getItem("hactiq_launch_splash") !== "false"
  );
  const [closeToTray, setCloseToTray] = useState(
    () => localStorage.getItem("hactiq_minimize_to_tray") !== "false"
  );
  const [autostart, setAutostart] = useState(false);

  useEffect(() => {
    if (isTauriDesktop()) {
      getAutostartEnabled().then(setAutostart).catch(() => {});
    }
  }, []);

  const cycleTheme = (next: "light" | "dark" | "system") => {
    setTheme(next);
    toast.success(`${next.charAt(0).toUpperCase() + next.slice(1)} theme applied`);
  };

  const handleToggleAutostart = async (checked: boolean) => {
    if (!isTauriDesktop()) {
      toast.error("Available in the desktop app only");
      return;
    }
    try {
      const actual = await setAutostartEnabled(checked);
      setAutostart(actual);
      toast.success(actual ? "Hactiq will launch on startup" : "Startup launch disabled");
    } catch (err: any) {
      toast.error(err?.message || "Could not update startup setting");
    }
  };

  const handleToggleTray = async (checked: boolean) => {
    setCloseToTray(checked);
    await setMinimizeToTray(checked);
    toast.success(
      checked ? "Closing minimizes to system tray" : "Closing quits Hactiq"
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          General
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Configure appearance, desktop behavior, and shortcuts.
        </p>
      </div>

      <div className="divide-y divide-border border-t border-b border-border">
        {/* Theme */}
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-medium text-foreground">Theme</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Choose how Hactiq looks on your desktop.
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-[8px] border border-border bg-muted/60 shrink-0">
            {(
              [
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
                { id: "system", label: "System", icon: Monitor },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => cycleTheme(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-card text-foreground border border-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  <Icon size={13} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Launch on startup */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Launch on startup</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Start Hactiq quietly in the system tray when you sign in.
            </p>
          </div>
          <Switch checked={autostart} onCheckedChange={handleToggleAutostart} />
        </div>

        {/* Close to tray */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Keep running in tray</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Clicking close hides Hactiq so reminders keep working. Quit anytime from the tray icon.
            </p>
          </div>
          <Switch checked={closeToTray} onCheckedChange={handleToggleTray} />
        </div>

        {/* Compact density */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Compact view</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Tighten card padding and spacing for higher density.
            </p>
          </div>
          <Switch
            checked={compact}
            onCheckedChange={(checked) => {
              setCompact(checked);
              localStorage.setItem("hactiq_compact_mode", String(checked));
              toast.success(checked ? "Compact view enabled" : "Compact view disabled");
            }}
          />
        </div>

        {/* Startup splash */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Startup splash</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Show the &ldquo;Getting Hactiq ready&rdquo; card when launching the desktop app.
            </p>
          </div>
          <Switch
            checked={launchSplash}
            onCheckedChange={(checked) => {
              setLaunchSplash(checked);
              localStorage.setItem("hactiq_launch_splash", String(checked));
              toast.success(checked ? "Startup splash enabled" : "Startup splash disabled");
            }}
          />
        </div>

        {/* Quick add global shortcut */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Global quick add</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Capture a goal from anywhere on your desktop.
            </p>
          </div>
          <kbd className="px-2.5 py-1 rounded-[6px] border border-border bg-muted text-[11px] font-mono text-foreground shrink-0">
            Ctrl + Shift + H
          </kbd>
        </div>

        {/* Publisher */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium text-foreground">Version</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Published by Mayank Dev
            </p>
          </div>
          <span className="text-[12px] font-mono text-muted-foreground shrink-0">
            v1.0.0
          </span>
        </div>
      </div>
    </div>
  );
}
