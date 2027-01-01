// src/components/desktop/DesktopReminderScheduler.tsx
// Lightweight in-app reminder scheduler that fires native OS notifications
// when Today's goals are still unfinished.
import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { useApp } from "../../app/store";
import { sendDesktopNotification } from "../../lib/desktop";

export function DesktopReminderScheduler() {
  const { goals } = useApp();
  const goalsRef = useRef(goals);
  goalsRef.current = goals;

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const setup = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }

      const enabled = localStorage.getItem("hactiq_desktop_notifs") === "true";
      const remindersOn = localStorage.getItem("hactiq_goal_reminders") !== "false";
      if (!enabled || !remindersOn) return;

      const rawInterval = Number(localStorage.getItem("hactiq_reminder_interval"));
      const minutes = [30, 60, 120, 240].includes(rawInterval) ? rawInterval : 60;

      timer = setInterval(() => {
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const remaining = (goalsRef.current || []).filter(
          (g) => g && g.date === todayStr && !g.completed
        ).length;

        if (remaining > 0) {
          sendDesktopNotification(
            "Hactiq reminder",
            remaining === 1
              ? "1 goal left for Today."
              : `${remaining} goals left for Today.`
          );
        }
      }, minutes * 60 * 1000);
    };

    setup();
    window.addEventListener("hactiq:notif-settings", setup);
    return () => {
      if (timer) clearInterval(timer);
      window.removeEventListener("hactiq:notif-settings", setup);
    };
  }, []);

  return null;
}
