// src/lib/pushNotifications.ts
import { supabase } from "@/lib/supabase";
import { auth } from "@/lib/firebase";

// Standard VAPID Public Key for Web Push.
// Can be customized via VITE_VAPID_PUBLIC_KEY in .env
export const VAPID_PUBLIC_KEY =
  import.meta.env.VITE_VAPID_PUBLIC_KEY ||
  "BPSUZegd3gp1gvUjNXXVk2egyR-u0UB237mX3WNcplZYthY_1OXFrw-yhKPQeGsTn3HIamsbb8z-cuiqwObmCtw";

/**
 * Converts a base64 URL-safe string to a Uint8Array for applicationServerKey
 */
export function urlB64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Detects if the current user agent is iOS (iPhone/iPad/iPod)
 */
export function isIOS(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Detects if the application is currently running as an installed standalone PWA
 */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const isMatchMedia = window.matchMedia("(display-mode: standalone)").matches;
  const isNavigatorStandalone = (window.navigator as any).standalone === true;
  return Boolean(isMatchMedia || isNavigatorStandalone);
}

/**
 * Checks if the browser environment supports Service Worker and PushManager
 */
export function isPushNotificationSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/**
 * Retrieves the current notification permission state
 */
export function getNotificationPermissionState(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

/**
 * Checks if the current browser already has an active push subscription
 */
export async function getExistingSubscription(): Promise<PushSubscription | null> {
  if (!isPushNotificationSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch (err) {
    console.warn("Error checking existing push subscription:", err);
    return null;
  }
}

/**
 * Subscribes the current device to Web Push and registers it in Supabase
 */
export async function subscribeToPush(
  userId?: string | null
): Promise<{ success: boolean; subscription?: PushSubscription; error?: string }> {
  try {
    if (!isPushNotificationSupported()) {
      // Check iOS specific case
      if (isIOS() && !isStandalone()) {
        return {
          success: false,
          error:
            "On iOS, push notifications require Hactiq to be added to your Home Screen first. Tap Share -> Add to Home Screen, then open Hactiq from your Home Screen."
        };
      }
      return {
        success: false,
        error: "Push notifications are not supported on this browser or device."
      };
    }

    // 1. Request Permission
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return {
        success: false,
        error: "Notification permission was not granted. Please enable notifications in your browser settings."
      };
    }

    // 2. Ensure Service Worker is ready
    const registration = await navigator.serviceWorker.ready;

    // 3. Get existing or create new subscription
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const applicationServerKey = urlB64ToUint8Array(VAPID_PUBLIC_KEY);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey as any
      });
    }

    // 4. Extract keys
    const rawKey = subscription.getKey ? subscription.getKey("p256dh") : null;
    const rawAuth = subscription.getKey ? subscription.getKey("auth") : null;

    const p256dh = rawKey
      ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(rawKey))))
      : "";
    const authKey = rawAuth
      ? btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(rawAuth))))
      : "";

    const activeUserId = userId || auth.currentUser?.uid || localStorage.getItem("hactiq_auth_uid");

    if (activeUserId) {
      // Save subscription in Supabase push_subscriptions table
      const { error: dbError } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: activeUserId,
          endpoint: subscription.endpoint,
          p256dh,
          auth: authKey,
          user_agent: navigator.userAgent || "Unknown PWA Client",
          updated_at: new Date().toISOString()
        },
        { onConflict: "endpoint" }
      );

      if (dbError) {
        console.warn("Could not save push subscription to Supabase:", dbError.message);
      }
    }

    return { success: true, subscription };
  } catch (err: any) {
    console.error("Subscription to push failed:", err);
    return {
      success: false,
      error: err.message || "Failed to subscribe to Web Push notifications."
    };
  }
}

/**
 * Unsubscribes the current device from Web Push and removes it from Supabase
 */
export async function unsubscribeFromPush(
  userId?: string | null
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!isPushNotificationSupported()) {
      return { success: true };
    }

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();

      const activeUserId = userId || auth.currentUser?.uid || localStorage.getItem("hactiq_auth_uid");
      if (activeUserId) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", endpoint);
      }
    }

    return { success: true };
  } catch (err: any) {
    console.error("Unsubscribe from push failed:", err);
    return { success: false, error: err.message || "Failed to unsubscribe." };
  }
}

/**
 * Triggers a local preview test notification via Service Worker
 */
export async function triggerLocalTestNotification(
  title = "Hactiq Reminder",
  body = "Consistency is key! Keep tracking your daily goals. 🚀"
): Promise<boolean> {
  try {
    if (!isPushNotificationSupported()) return false;

    if (Notification.permission !== "granted") {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return false;
    }

    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, {
      body,
      icon: "/favicon/web-app-manifest-192x192.png",
      badge: "/favicon/favicon-96x96.png",
      tag: "hactiq-test",
      vibrate: [200, 100, 200],
      data: { url: "/" }
    });
    return true;
  } catch (err) {
    console.error("Local test notification failed:", err);
    return false;
  }
}
