/* Election Watch — Web Push service worker (browser / PWA). */

function notifyClients(payload) {
  return self.clients
    .matchAll({ type: "window", includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        client.postMessage({
          type: "announcement-push",
          id: payload?.id,
          electionId: payload?.electionId,
        });
      }
    });
}

self.addEventListener("push", (event) => {
  let payload = {
    title: "Election Watch",
    body: "New announcement",
    data: { type: "announcement" },
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        data: {
          type: parsed.type || "announcement",
          id: parsed.id,
          electionId: parsed.electionId,
        },
      };
    }
  } catch {
    try {
      const text = event.data?.text?.();
      if (text) payload.body = text;
    } catch {
      /* ignore */
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        data: payload.data,
        icon: "/favicon.ico",
        badge: "/favicon.ico",
        tag: payload.data?.id
          ? `announcement-${payload.data.id}`
          : "announcement",
        renotify: true,
      }),
      notifyClients(payload.data),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || { type: "announcement" };
  const isVote = data.type === "vote-recorded";
  const targetUrl = isVote ? "/home" : "/announcements";

  event.waitUntil(
    (async () => {
      if (!isVote) await notifyClients(data);

      const allClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of allClients) {
        if ("focus" in client) {
          await client.focus();
          if (!isVote) {
            client.postMessage({
              type: "announcement-push",
              id: data.id,
              electionId: data.electionId,
              open: true,
            });
          }
          if ("navigate" in client) {
            try {
              await client.navigate(targetUrl);
            } catch {
              /* ignore navigate errors */
            }
          }
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })(),
  );
});
