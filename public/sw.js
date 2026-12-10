self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (daftarKunci) {
        return Promise.all(
          daftarKunci.map(function (kunci) {
            return caches.delete(kunci);
          })
        );
      })
      .catch(function () {})
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request));
  }
});

self.addEventListener("push", function (event) {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: "ArkanaCBT", body: event.data.text() };
  }

  const title = data.title || "ArkanaCBT";
  const options = {
    body: data.body || "",
    icon: data.icon || "/pwa-icon/192",
    badge: data.badge || "/pwa-icon/96?badge=1",
    ...(data.image ? { image: data.image } : {}),
    vibrate: [120, 60, 120],
    data: {
      url: data.url || "/ujian",
    },
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then(function (windowClients) {
          for (let i = 0; i < windowClients.length; i++) {
            windowClients[i].postMessage({
              type: "ARKANA_PUSH_MASUK",
              url: options.data.url,
            });
          }
        }),
    ])
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/ujian";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(function (windowClients) {
        for (let i = 0; i < windowClients.length; i++) {
          const client = windowClients[i];
          if (client.url.includes(targetUrl) && "focus" in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});
