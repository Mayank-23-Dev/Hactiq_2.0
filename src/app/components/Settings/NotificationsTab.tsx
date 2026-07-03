// src/app/components/settings/NotificationsTab.tsx
import { useState, useEffect } from "react";
import { Label } from "@/app/components/ui/label";
import { Switch } from "@/app/components/ui/switch";
import { toast } from "sonner";
import { Bell, Save, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { auth } from "@/lib/firebase";

export function NotificationsTab() {
  const [emailDigest, setEmailDigest] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(false);
  const [taskUpdates, setTaskUpdates] = useState(true);
  const [loading, setLoading] = useState(true);

  const [localReminders, setLocalReminders] = useState(() => {
    return localStorage.getItem("hactiq_local_reminders") === "true";
  });

  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return false;
    }
    
    if (Notification.permission === "granted") {
      return true;
    }

    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      toast.success("Notifications enabled successfully!");
      return true;
    } else {
      toast.error("Notification permission denied.");
      return false;
    }
  };

  const handleToggleLocalReminders = async (checked: boolean) => {
    if (checked) {
      const granted = await requestNotificationPermission();
      if (granted) {
        setLocalReminders(true);
        localStorage.setItem("hactiq_local_reminders", "true");
        toast.success("Mobile reminders enabled (every 3 hours)!");
      }
    } else {
      setLocalReminders(false);
      localStorage.setItem("hactiq_local_reminders", "false");
      toast.success("Mobile reminders disabled.");
    }
  };

  const sendTestNotif = () => {
    const messages = [
      "Time check! Keep pushing towards your goals 🚀",
      "Did you check in on your habits today? Keep tracking! 💧",
      "You're doing great! Check your Kanban Board to see what's next.",
      "Consistency is key! Log your completed goals to keep your streak alive 🔥"
    ];
    const randomMsg = messages[Math.floor(Math.random() * messages.length)];
    
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.showNotification("Hactiq 3.0 Reminder", {
          body: randomMsg,
          icon: "/favicon/web-app-manifest-192x192.png",
          badge: "/favicon/favicon-96x96.png",
          vibrate: [200, 100, 200],
          tag: "hactiq-reminder"
        });
      });
    } else {
      new Notification("Hactiq 3.0 Reminder", {
        body: randomMsg,
        icon: "/favicon/web-app-manifest-192x192.png"
      });
    }
    toast.success("Test notification fired!");
  };

  const triggerTestNotification = () => {
    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }

    if (Notification.permission !== "granted") {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          sendTestNotif();
        } else {
          toast.error("Please enable notification permissions first.");
        }
      });
    } else {
      sendTestNotif();
    }
  };

  // Background reminder effect
  useEffect(() => {
    if (!localReminders) return;

    const checkReminder = () => {
      const lastFired = localStorage.getItem("hactiq_last_reminder_time");
      const now = Date.now();
      const THREE_HOURS = 3 * 60 * 60 * 1000;

      if (!lastFired || now - parseInt(lastFired, 10) >= THREE_HOURS) {
        sendTestNotif();
        localStorage.setItem("hactiq_last_reminder_time", String(now));
      }
    };

    checkReminder();
    const interval = setInterval(checkReminder, 60 * 1000);
    return () => clearInterval(interval);
  }, [localReminders]);

  // Load preferences from Supabase
  useEffect(() => {
    const loadPreferences = async () => {
      const userId = auth.currentUser?.uid;
      if (!userId) {
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from("user_preferences")
          .select("email_digest, push_notifications, task_updates")
          .eq("id", userId)
          .single();

        if (data) {
          setEmailDigest(data.email_digest ?? true);
          setPushNotifs(data.push_notifications ?? false);
          setTaskUpdates(data.task_updates ?? true);
        }
      } catch (err) {
        console.error("Error loading notification preferences:", err);
      } finally {
        setLoading(false);
      }
    };

    loadPreferences();
  }, []);

  const handleSave = async () => {
    const userId = auth.currentUser?.uid;
    if (!userId) {
      toast.error("You must be logged in to save preferences.");
      return;
    }
    try {
      const { error } = await supabase.from("user_preferences").upsert({
        id: userId,
        email_digest: emailDigest,
        push_notifications: pushNotifs,
        task_updates: taskUpdates
      });

      if (error) throw error;
      toast.success("Notification preferences saved successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to save preferences");
    }
  };

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-xl p-8 shadow-sm flex items-center justify-center min-h-[200px]">
        <span className="text-sm text-muted-foreground">Loading preferences...</span>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-xl p-4 sm:p-8 shadow-sm space-y-8 relative overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-border/40 pb-6">
        <h2 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
          <Bell className="text-primary w-6 h-6" /> Notification Settings
        </h2>
        <p className="text-sm text-muted-foreground">
          Choose how you want to be notified about workspace updates.
        </p>
      </div>

      <div className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <Label className="text-sm font-semibold text-foreground">Email Digest</Label>
              <p className="text-xs text-muted-foreground">
                Receive a daily summary of your board activity via email.
              </p>
            </div>
            <Switch checked={emailDigest} onCheckedChange={setEmailDigest} className="data-[state=checked]:bg-primary" />
          </div>

          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <Label className="text-sm font-semibold text-foreground">Desktop Push Notifications</Label>
              <p className="text-xs text-muted-foreground">
                Get notified in your browser when tasks are assigned to you.
              </p>
            </div>
            <Switch checked={pushNotifs} onCheckedChange={setPushNotifs} className="data-[state=checked]:bg-primary" />
          </div>

          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <Label className="text-sm font-semibold text-foreground">Task Updates</Label>
              <p className="text-xs text-muted-foreground">
                Be notified when tasks you're assigned to are moved or updated.
              </p>
            </div>
            <Switch checked={taskUpdates} onCheckedChange={setTaskUpdates} className="data-[state=checked]:bg-primary" />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background animate-fade-in">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-primary" /> Mobile Periodic Reminders
                </Label>
                <span className="text-[9px] font-black bg-foreground text-background px-1.5 py-0.5 rounded-md tracking-wider select-none">
                  3.0
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Trigger a random goal tracking/encouragement reminder on your device every 3 hours.
              </p>
            </div>
            <div className="flex items-center gap-3 self-end sm:self-center">
              <button
                type="button"
                onClick={triggerTestNotification}
                className="px-3 py-1.5 text-xs bg-accent text-accent-foreground hover:bg-accent/80 font-bold rounded-lg border border-border transition-colors cursor-pointer"
              >
                Test Notif
              </button>
              <Switch checked={localReminders} onCheckedChange={handleToggleLocalReminders} className="data-[state=checked]:bg-primary" />
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            onClick={handleSave}
            className="w-full sm:w-auto px-6 py-3 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg flex items-center justify-center gap-2 shadow-sm transition-all duration-200 cursor-pointer text-sm"
          >
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}

