// public/sw.js
// Hactiq PWA Service Worker with Background Web Push

const CACHE_NAME = "hactiq-cache-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// ==========================================
// PUSH EVENT LISTENER (Wakes up when app is closed)
// ==========================================
self.addEventListener("push", (event) => {
  let data = {};
  
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || "Hactiq Reminder";
  const body = data.body || "Keep track of your goals and habits today! 🚀";
  const url = data.url || "/";
  const icon = data.icon || "/favicon/web-app-manifest-192x192.png";
  const badge = data.badge || "/favicon/favicon-96x96.png";
  const tag = data.tag || "hactiq-notification";

  const options = {
    body,
    icon,
    badge,
    tag,
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url,
      timestamp: Date.now()
    },
    actions: [
      { action: "open", title: "View Goal" },
      { action: "dismiss", title: "Dismiss" }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ==========================================
// NOTIFICATION CLICK HANDLER
// ==========================================
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") {
    return;
  }

  const rawUrl = event.notification.data?.url || "/";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      // If a window is already open, focus it and navigate if needed
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if ("focus" in client) {
          if (client.url === targetUrl) {
            return client.focus();
          } else if ("navigate" in client) {
            client.focus();
            return client.navigate(targetUrl);
          }
        }
      }
      // Otherwise open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
