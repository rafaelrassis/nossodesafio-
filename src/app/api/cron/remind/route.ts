import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { MIN_MEMBERS, todayState } from "@/lib/streak";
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
    where: { status: "ACTIVE" },
    select: { id: true, title: true, currentStreak: true },
  });

  let notified = 0;

  for (const ch of list) {
    const state = await todayState(ch.id);
    if (state.solo || state.dayComplete || state.members.length < MIN_MEMBERS) continue;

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
