// src/app/components/Settings/NotificationsTab.tsx
import { useState, useEffect } from "react";
import { Switch } from "@/app/components/ui/switch";
import { toast } from "sonner";
import { supabase, getAuthUser } from "@/lib/supabase";
import { isTauriDesktop, sendDesktopNotification } from "@/lib/desktop";

const REMINDER_INTERVALS = [
  { value: 30, label: "30m" },
  { value: 60, label: "1h" },
  { value: 120, label: "2h" },
  { value: 240, label: "4h" },
] as const;

export function NotificationsTab() {
  const [desktopNotifs, setDesktopNotifs] = useState(
    () => localStorage.getItem("hactiq_desktop_notifs") === "true"
  );
  const [goalReminders, setGoalReminders] = useState(
    () => localStorage.getItem("hactiq_goal_reminders") !== "false"
  );
  const [reminderInterval, setReminderInterval] = useState<number>(() => {
    const raw = Number(localStorage.getItem("hactiq_reminder_interval"));
    return [30, 60, 120, 240].includes(raw) ? raw : 60;
  });
  const [taskUpdates, setTaskUpdates] = useState(
    () => localStorage.getItem("hactiq_task_updates") !== "false"
  );
  const [emailDigest, setEmailDigest] = useState(false);
  const [permStatus, setPermStatus] = useState<"granted" | "denied" | "prompt">("prompt");
  const [testing, setTesting] = useState(false);

  // Check real OS / browser notification permission
  const refreshPermission = async () => {
    try {
      if (isTauriDesktop()) {
        const notif = await import("@tauri-apps/plugin-notification");
        const granted = await notif.isPermissionGranted();
        setPermStatus(granted ? "granted" : "prompt");
        return granted;
      }
      if (typeof window !== "undefined" && "Notification" in window) {
        setPermStatus(Notification.permission === "granted" ? "granted" : Notification.permission === "denied" ? "denied" : "prompt");
        return Notification.permission === "granted";
      }
    } catch {
      setPermStatus("prompt");
    }
    return false;
  };

  useEffect(() => {
    refreshPermission();

    const loadPrefs = async () => {
      const userId = getAuthUser()?.uid;
      if (!userId) return;
      try {
        const { data } = await supabase
          .from("user_preferences")
          .select("email_digest, push_notifications, task_updates")
          .eq("id", userId)
          .maybeSingle();

        if (data) {
          if (typeof data.email_digest === "boolean") setEmailDigest(data.email_digest);
          if (typeof data.task_updates === "boolean") {
            setTaskUpdates(data.task_updates);
            localStorage.setItem("hactiq_task_updates", String(data.task_updates));
          }
          if (typeof data.push_notifications === "boolean") {
            setDesktopNotifs(data.push_notifications);
            localStorage.setItem("hactiq_desktop_notifs", String(data.push_notifications));
          }
        }
      } catch {
        // Non-blocking — keep local preferences
      }
    };

    loadPrefs();
  }, []);

  const persistRemote = async (updates: Record<string, boolean>) => {
    const userId = getAuthUser()?.uid;
    if (!userId) return;
    try {
      await supabase.from("user_preferences").upsert({
        id: userId,
        ...updates,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Saved locally already
    }
  };

  const handleToggleDesktop = async (checked: boolean) => {
    if (checked) {
      let granted = await refreshPermission();
      if (!granted) {
        try {
          if (isTauriDesktop()) {
            const notif = await import("@tauri-apps/plugin-notification");
            const perm = await notif.requestPermission();
            granted = perm === "granted";
          } else if (typeof window !== "undefined" && "Notification" in window) {
            const perm = await Notification.requestPermission();
            granted = perm === "granted";
          }
        } catch {
          granted = false;
        }
      }

      if (!granted) {
        setPermStatus("denied");
        setDesktopNotifs(false);
        localStorage.setItem("hactiq_desktop_notifs", "false");
        toast.error("Notifications blocked by your OS settings.");
        return;
      }

      setPermStatus("granted");
    }

    setDesktopNotifs(checked);
    localStorage.setItem("hactiq_desktop_notifs", String(checked));
    window.dispatchEvent(new Event("hactiq:notif-settings"));
    persistRemote({ push_notifications: checked });
    toast.success(checked ? "Desktop notifications enabled" : "Desktop notifications disabled");
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const ok = await sendDesktopNotification(
        "Hactiq reminder",
        "Desktop notifications are working properly."
      );
      if (ok) {
        setPermStatus("granted");
        toast.success("Test notification sent");
      } else {
        toast.error("Could not send notification. Check OS notification permissions.");
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground">
          Notifications
        </h1>
        <p className="text-[13px] text-muted-foreground mt-1">
          Manage native desktop alerts and goal reminder timing.
        </p>
      </div>

      <div className="divide-y divide-border border-t border-b border-border">
        {/* Native desktop notifications */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Desktop notifications</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              {permStatus === "granted"
                ? "Native OS alerts are allowed on this device."
                : permStatus === "denied"
                ? "Blocked by system settings. Allow notifications for Hactiq in your OS."
                : "Show native reminders for goals, habits, and shared updates."}
            </p>
          </div>
          <Switch
            checked={desktopNotifs}
            onCheckedChange={handleToggleDesktop}
          />
        </div>

        {/* Test notification row */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Test alert</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Send a sample native notification to verify delivery.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendTest}
            disabled={testing}
            className="h-8 px-3 rounded-[8px] border border-border bg-card hover:bg-muted text-[12px] font-medium text-foreground transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            {testing ? "Sending..." : "Send test"}
          </button>
        </div>

        {/* Periodic goal reminders */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Goal reminders</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Nudge you while Hactiq is open if Today&apos;s goals are still unfinished.
            </p>
          </div>
          <Switch
            checked={goalReminders}
            onCheckedChange={(checked) => {
              setGoalReminders(checked);
              localStorage.setItem("hactiq_goal_reminders", String(checked));
              window.dispatchEvent(new Event("hactiq:notif-settings"));
              toast.success(checked ? "Goal reminders enabled" : "Goal reminders paused");
            }}
          />
        </div>

        {/* Reminder interval selector */}
        <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Reminder interval</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              How often to check for incomplete goals.
            </p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-[8px] border border-border bg-muted/60 shrink-0">
            {REMINDER_INTERVALS.map((opt) => {
              const active = reminderInterval === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!goalReminders}
                  onClick={() => {
                    setReminderInterval(opt.value);
                    localStorage.setItem("hactiq_reminder_interval", String(opt.value));
                    window.dispatchEvent(new Event("hactiq:notif-settings"));
                    toast.success(`Reminder interval set to ${opt.label}`);
                  }}
                  className={`px-2.5 py-1.5 rounded-[6px] text-[12px] font-mono font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                    active
                      ? "bg-card text-foreground border border-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Collaboration updates */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Board &amp; collaboration updates</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Alert when tasks are assigned or updated on shared boards.
            </p>
          </div>
          <Switch
            checked={taskUpdates}
            onCheckedChange={(checked) => {
              setTaskUpdates(checked);
              localStorage.setItem("hactiq_task_updates", String(checked));
              persistRemote({ task_updates: checked });
              toast.success(checked ? "Board alerts enabled" : "Board alerts muted");
            }}
          />
        </div>

        {/* Email digest */}
        <div className="py-4.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-foreground">Email digest</p>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Daily summary of finished goals sent to your account email.
            </p>
          </div>
          <Switch
            checked={emailDigest}
            onCheckedChange={(checked) => {
              setEmailDigest(checked);
              persistRemote({ email_digest: checked });
              toast.success(checked ? "Email digest enabled" : "Email digest disabled");
            }}
          />
        </div>
      </div>

      <p className="text-[12px] text-muted-foreground">
        Changes save automatically. Native alerts are delivered by your operating system while Hactiq is running.
      </p>
    </div>
  );
}
