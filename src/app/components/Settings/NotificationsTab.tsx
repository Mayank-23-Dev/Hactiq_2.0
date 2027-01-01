// src/app/components/Settings/NotificationsTab.tsx
import { useState, useEffect } from "react";
import { Label } from "@/app/components/ui/label";
import { Switch } from "@/app/components/ui/switch";
import { toast } from "sonner";
import {
  Bell,
  Save,
  Smartphone,
  Globe,
  Info,
  CheckCircle2,
  AlertTriangle,
  Send
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { auth } from "@/lib/firebase";
import {
  isPushNotificationSupported,
  isIOS,
  isStandalone,
  getExistingSubscription,
  subscribeToPush,
  unsubscribeFromPush,
  triggerLocalTestNotification
} from "@/lib/pushNotifications";

export function NotificationsTab() {
  const [emailDigest, setEmailDigest] = useState(true);
  const [pushNotifs, setPushNotifs] = useState(false);
  const [taskUpdates, setTaskUpdates] = useState(true);
  const [periodicReminders, setPeriodicReminders] = useState(true);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);

  // Environment detection states
  const [pushSupported, setPushSupported] = useState(true);
  const [onIOS, setOnIOS] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const checkEnvironment = async () => {
      const supported = isPushNotificationSupported();
      const iosDevice = isIOS();
      const standaloneMode = isStandalone();

      setPushSupported(supported);
      setOnIOS(iosDevice);
      setStandalone(standaloneMode);

      // Check active browser subscription
      const existingSub = await getExistingSubscription();
      if (existingSub) {
        setPushNotifs(true);
      }
    };

    checkEnvironment();
  }, []);

  // Load preferences from Supabase
  useEffect(() => {
    const loadPreferences = async () => {
      const userId = auth.currentUser?.uid;
      if (!userId) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await supabase
          .from("user_preferences")
          .select("email_digest, push_notifications, task_updates")
          .eq("id", userId)
          .single();

        if (data) {
          setEmailDigest(data.email_digest ?? true);
          setTaskUpdates(data.task_updates ?? true);
          // If preference is true or device has active push subscription
          if (data.push_notifications) {
            setPushNotifs(true);
          }
        }
      } catch (err) {
        console.error("Error loading notification preferences:", err);
      } finally {
        setLoading(false);
      }
    };

    loadPreferences();
  }, []);

  // Handle Push Notification Toggle
  const handleTogglePush = async (checked: boolean) => {
    const userId = auth.currentUser?.uid;

    if (checked) {
      // Check iOS specific limitation
      if (onIOS && !standalone) {
        toast.error("On iOS, Hactiq must be added to your Home Screen first!");
        return;
      }

      setSubscribing(true);
      try {
        const result = await subscribeToPush(userId);
        if (result.success) {
          setPushNotifs(true);
          toast.success("Push notifications enabled! Works even when Hactiq is closed.");

          if (userId) {
            await supabase
              .from("user_preferences")
              .upsert({ id: userId, push_notifications: true });
          }
        } else {
          toast.error(result.error || "Failed to enable push notifications.");
          setPushNotifs(false);
        }
      } catch (err: any) {
        toast.error(err.message || "Could not register push notifications.");
        setPushNotifs(false);
      } finally {
        setSubscribing(false);
      }
    } else {
      setSubscribing(true);
      try {
        await unsubscribeFromPush(userId);
        setPushNotifs(false);
        toast.success("Push notifications disabled.");

        if (userId) {
          await supabase
            .from("user_preferences")
            .upsert({ id: userId, push_notifications: false });
        }
      } catch (err: any) {
        toast.error(err.message || "Failed to unsubscribe.");
      } finally {
        setSubscribing(false);
      }
    }
  };

  const handleTestNotification = async () => {
    if (!pushNotifs) {
      toast.info("Enabling notifications first...");
      await handleTogglePush(true);
    }

    const testMessages = [
      "Keep pushing! Log your daily habits to maintain your streak. 🚀",
      "Time check! Take 2 minutes to review your active Kanban goals.",
      "Consistency beats motivation. Check in on today's objectives!",
      "Great job staying focused today! Check your board for what's next."
    ];
    const randomMsg = testMessages[Math.floor(Math.random() * testMessages.length)];

    const success = await triggerLocalTestNotification("Hactiq Goal Reminder", randomMsg);
    if (success) {
      toast.success("Test notification fired! Check your system notification banner.");
    } else {
      toast.error("Could not trigger notification. Ensure browser permissions are allowed.");
    }
  };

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
        task_updates: taskUpdates,
        updated_at: new Date().toISOString()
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
          Configure how and when Hactiq reaches you with goal reminders, board activity, and habit streaks.
        </p>
      </div>

      {/* iOS PWA Requirement Banner (Only shown if user visits on iOS Safari in browser mode) */}
      {onIOS && !standalone && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 text-sm space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Apple iOS Setup Requirement</span>
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            iOS requires web apps to be installed to the Home Screen before background notifications can be delivered.
            Tap the <strong>Share</strong> icon in Safari ➔ tap <strong>Add to Home Screen</strong>, then launch Hactiq from your Home Screen.
          </p>
        </div>
      )}

      {/* System Capability Status */}
      <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-lg bg-muted/40 border border-border/60 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-foreground">PWA Mode:</span>
          {standalone ? (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Installed Standalone
            </span>
          ) : (
            <span className="text-muted-foreground">Browser Tab</span>
          )}
        </div>
        <span className="opacity-30">•</span>
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-foreground">Web Push:</span>
          {pushSupported ? (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> Supported on this device
            </span>
          ) : (
            <span className="text-destructive font-medium">Not supported in this browser</span>
          )}
        </div>
        <span className="opacity-30">•</span>
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-foreground">Status:</span>
          {pushNotifs ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Active (App Closed OK)</span>
          ) : (
            <span>Inactive</span>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div className="space-y-4">
          {/* Main Background Push Notification Switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-primary" /> Background PWA Push Notifications
                </Label>
                <span className="text-[9px] font-black bg-primary text-primary-foreground px-2 py-0.5 rounded-full tracking-wider select-none">
                  WORKS CLOSED
                </span>
              </div>
              <p className="text-xs text-muted-foreground max-w-xl">
                Receive goal reminders and streak prompts on this device even when Hactiq is closed or running in the background.
              </p>
            </div>
            <div className="flex items-center gap-3 self-end sm:self-center">
              <button
                type="button"
                onClick={handleTestNotification}
                className="px-3 py-1.5 text-xs bg-accent text-accent-foreground hover:bg-accent/80 font-medium rounded-lg border border-border transition-colors cursor-pointer flex items-center gap-1.5"
                title="Send a sample notification banner to test system delivery"
              >
                <Send className="w-3 h-3" /> Test Notif
              </button>
              <Switch
                checked={pushNotifs}
                disabled={subscribing}
                onCheckedChange={handleTogglePush}
                className="data-[state=checked]:bg-primary"
              />
            </div>
          </div>

          {/* Periodic Reminders */}
          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-primary" /> Periodic Habit & Goal Check-ins
                </Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Automated periodic check-ins throughout the day to keep your focus aligned with active boards.
              </p>
            </div>
            <Switch
              checked={periodicReminders}
              onCheckedChange={setPeriodicReminders}
              className="data-[state=checked]:bg-primary"
            />
          </div>

          {/* Task Updates */}
          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <Label className="text-sm font-semibold text-foreground">Task & Collaboration Updates</Label>
              <p className="text-xs text-muted-foreground">
                Be notified when collaborators assign tasks to you, update checklist items, or comment on shared boards.
              </p>
            </div>
            <Switch
              checked={taskUpdates}
              onCheckedChange={setTaskUpdates}
              className="data-[state=checked]:bg-primary"
            />
          </div>

          {/* Email Digest */}
          <div className="flex items-center justify-between gap-4 p-5 border border-border rounded-xl bg-input-background">
            <div className="space-y-1">
              <Label className="text-sm font-semibold text-foreground">Email Digest</Label>
              <p className="text-xs text-muted-foreground">
                Receive a daily summary of your board activity and completed goals via email.
              </p>
            </div>
            <Switch
              checked={emailDigest}
              onCheckedChange={setEmailDigest}
              className="data-[state=checked]:bg-primary"
            />
          </div>
        </div>

        {/* Informational Hint about Background Dispatch */}
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-muted/30 border border-border/50 text-xs text-muted-foreground">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">How background delivery works</p>
            <p className="leading-relaxed">
              When notifications are enabled, this device is registered with standard VAPID Web Push. When our server or scheduler triggers a reminder, your operating system wakes up the Service Worker in the background without needing Hactiq open in any tab.
            </p>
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
