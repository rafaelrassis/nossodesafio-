import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "./prisma";

let configured = false;

function ready(): boolean {
  const pub = process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  if (!configured) {
    setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:oi@nossodesafio.app", pub, priv);
    configured = true;
  }
  return true;
}

type Payload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  /** Com isso a notificacao mostra o botao "Bater agora" (check-in sem abrir o app). */
  challengeId?: string;
};

/** Envia pra todos os devices dos usuarios. Limpa subscription morta (404/410). */
export async function sendTo(userIds: string[], payload: Payload): Promise<number> {
  if (!userIds.length || !ready()) return 0;

  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  let sent = 0;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload)
        );
        sent += 1;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        }
      }
    })
  );
  return sent;
}

/** "Faltam 4h12" a partir do instante de virada do dia. */
export function hoursLeft(endsAt: string): string {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "o dia está virando";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `faltam ${h}h${String(m).padStart(2, "0")}` : `faltam ${m}min`;
}
