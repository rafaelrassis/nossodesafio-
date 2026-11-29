/* Nosso Desafio — service worker: push, acao "Bater agora" e abrir o app. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Nosso Desafio", body: event.data ? event.data.text() : "" };
  }

  // Com challengeId a notificacao ganha o botao de check-in:
  // o dia fecha sem abrir o app, direto da tela de bloqueio.
  const actions = data.challengeId ? [{ action: "checkin", title: "Bater agora" }] : [];

  event.waitUntil(
    self.registration.showNotification(data.title || "Nosso Desafio", {
      body: data.body || "",
      tag: data.tag || "nossodesafio",
      renotify: true,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      actions,
      data: { url: data.url || "/", challengeId: data.challengeId || null },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  event.notification.close();

  if (event.action === "checkin" && data.challengeId) {
    event.waitUntil(quickCheckin(data.challengeId));
    return;
  }
  event.waitUntil(openApp(data.url || "/"));
});

/** Check-in pelo cookie de sessao do proprio device — nenhum token viaja no push. */
async function quickCheckin(challengeId) {
  try {
    const res = await fetch(`/api/challenges/${challengeId}/checkin`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: "{}",
    });

    if (res.status === 401)
      return confirmar("Abra o app pra bater o dia", "A sessão expirou neste device.");
    if (!res.ok) return confirmar("Não deu pra bater agora", "Abra o app e tente de novo.");

    const { today } = await res.json();
    const faltam = (today && today.members ? today.members : []).filter((m) => !m.checkedIn);

    return faltam.length === 0
      ? confirmar("Dia fechado pelos dois 🔥", "Streak mantida.")
      : confirmar("Check-in feito ✅", `Agora falta ${faltam.map((m) => m.name).join(" e ")}.`);
  } catch {
    return confirmar("Sem conexão", "Abra o app pra bater o dia.");
  }
}

function confirmar(title, body) {
  return self.registration.showNotification(title, {
    body,
    tag: "nd-confirma",
    renotify: true,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: "/" },
  });
}

async function openApp(url) {
  const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of list) {
    if (client.url.includes(self.location.origin) && "focus" in client) {
      if ("navigate" in client) await client.navigate(url);
      return client.focus();
    }
  }
  return self.clients.openWindow(url);
}
