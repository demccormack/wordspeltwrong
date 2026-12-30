const CACHE = "wordspeltwrong-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Network first, so visitors always get the latest version; the cache only covers being offline.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== location.origin
  )
    return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || Response.error()),
      ),
  );
});

// Daily flattening reminders. Late arrivals are discarded, as reminders expire at 8 pm local time.
self.addEventListener("push", (event) => {
  let reminder;
  try {
    reminder = event.data?.json();
  } catch {
    return;
  }
  if (!reminder?.title || !(Date.now() < reminder.expires_at)) return;

  event.waitUntil(
    self.registration.showNotification(reminder.title, {
      body: reminder.body,
      icon: "/icon-192.png",
      tag: "daily-flattening",
    }),
  );
});

// Every reminder leads to the dashboard, where the daily flattening happens.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const dashboard = new URL("/", location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) => client.url === dashboard);
        return open ? open.focus() : self.clients.openWindow(dashboard);
      }),
  );
});
