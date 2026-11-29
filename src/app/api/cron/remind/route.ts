import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { DEFAULT_REMINDER_HOUR, MIN_MEMBERS, todayState } from "@/lib/streak";
import { localHour } from "@/lib/day";
import { hoursLeft, sendTo } from "@/lib/push";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Lembrete do fim da noite: avisa so quem ainda esta devendo o dia.
 * Quem ja bateu nao recebe nada — notificacao inutil e o que faz desinstalar.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Nao autorizado" }, { status: 401 });

  const list = await prisma.challenge.findMany({
    where: { status: "ACTIVE", archivedAt: null },
    select: {
      id: true, title: true, currentStreak: true, reminderHour: true,
      couple: { select: { timezone: true } },
    },
  });

  // CRON_HOURLY=1 + cron de hora em hora (plano Pro) respeita reminderHour.
  // No Hobby o cron roda 1x/dia: ignora o horario e avisa todo mundo que deve.
  const hourly = process.env.CRON_HOURLY === "1";

  let notified = 0;

  for (const ch of list) {
    if (hourly && localHour(ch.couple.timezone) !== (ch.reminderHour ?? DEFAULT_REMINDER_HOUR))
      continue;

    const state = await todayState(ch.id);
    if (state.solo || state.dayComplete || state.frozen) continue;
    if (state.members.length < MIN_MEMBERS) continue;

    const pendentes = state.members.filter((m) => !m.checkedIn);
    const quemBateu = state.members.find((m) => m.checkedIn);

    const body = quemBateu
      ? `${quemBateu.name} bateu ${quemBateu.at}. ${hoursLeft(state.endsAt)} pra virar o dia.`
      : ch.currentStreak > 0
        ? `Streak de ${ch.currentStreak} dias em risco — ${hoursLeft(state.endsAt)}.`
        : `Ninguem bateu ainda. ${hoursLeft(state.endsAt)} pra virar o dia.`;

    notified += await sendTo(pendentes.map((m) => m.id), {
      title: ch.title,
      body,
      tag: `remind-${ch.id}`,
      url: "/",
      challengeId: ch.id,
    });
  }

  return NextResponse.json({ notified });
}
