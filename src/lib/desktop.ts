// src/lib/desktop.ts
// Lightweight helpers for running Hactiq as a Tauri v2 desktop app
// with graceful fallback when previewed in a browser.

export function isTauriDesktop(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriDesktop()) {
    const { openUrl } = await import("@tauri-apps/plugin-opener");
    await openUrl(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function startDesktopOAuthLoopback(): Promise<{
  callbackUrl: string;
  waitForQuery: Promise<string>;
}> {
  const { invoke } = await import("@tauri-apps/api/core");
  const { listen } = await import("@tauri-apps/api/event");

  let unlistenFn: (() => void) | null = null;
  const waitForQuery = new Promise<string>(async (resolve, reject) => {
    const timer = setTimeout(() => {
      if (unlistenFn) unlistenFn();
      reject(new Error("Sign-in timed out. Please try again."));
    }, 3 * 60 * 1000);

    try {
      unlistenFn = await listen<string>("oauth-callback", (event) => {
        clearTimeout(timer);
        if (unlistenFn) unlistenFn();
        resolve(event.payload);
      });
    } catch (err) {
      clearTimeout(timer);
      reject(err);
    }
  });

  const callbackUrl = await invoke<string>("start_oauth_loopback");
  return { callbackUrl, waitForQuery };
}

export async function sendDesktopNotification(title: string, body: string): Promise<boolean> {
  try {
    if (isTauriDesktop()) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("send_branded_notification", { title, body });
      return true;
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission !== "granted") {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return false;
      }
      new Notification(title, { body });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function hideQuickAddWindow(): Promise<void> {
  if (!isTauriDesktop()) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("hide_quick_add");
  } catch {}
}

export async function setMinimizeToTray(enabled: boolean): Promise<void> {
  localStorage.setItem("hactiq_minimize_to_tray", String(enabled));
  if (!isTauriDesktop()) return;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_minimize_to_tray", { enabled });
  } catch {}
}

export async function getAutostartEnabled(): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<boolean>("get_autostart_enabled");
  } catch {
    return false;
  }
}

export async function setAutostartEnabled(enabled: boolean): Promise<boolean> {
  if (!isTauriDesktop()) return false;
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<boolean>("set_autostart_enabled", { enabled });
}
