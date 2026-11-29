import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { todayState } from "@/lib/streak";
import { today } from "@/lib/day";
import { hoursLeft, sendTo } from "@/lib/push";

/** POST { note? }: check-in de hoje. Idempotente — o unique no schema barra duplicata. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const challenge = await prisma.challenge.findUnique({
    where: { id },
    select: { title: true, coupleId: true, status: true, couple: { select: { timezone: true } } },
  });
  if (!challenge || !user.coupleId || challenge.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });
  if (challenge.status !== "ACTIVE")
    return NextResponse.json({ error: "Desafio encerrado" }, { status: 409 });

  const day = today(challenge.couple.timezone);
  const { note } = (await req.json().catch(() => ({}))) as { note?: string };
  const clean = note?.trim() ? note.trim().slice(0, 280) : null;

  await prisma.checkIn.upsert({
    where: { challengeId_userId_day: { challengeId: id, userId: user.id, day } },
    create: { challengeId: id, userId: user.id, day, note: clean },
    update: { note: clean },
  });

  const state = await todayState(id);

  // avisa quem ainda esta devendo — o gancho do loop diario
  const pendentes = state.members.filter((m) => !m.checkedIn).map((m) => m.id);
  if (!state.solo && pendentes.length) {
    await sendTo(pendentes, {
      title: `${user.name} bateu ${state.members.find((m) => m.id === user.id)?.at ?? ""}`.trim(),
      body: `${challenge.title} — falta você, ${hoursLeft(state.endsAt)} pra virar o dia.`,
      tag: `checkin-${id}`,
      url: "/",
      challengeId: id,
    });
  }

  return NextResponse.json({ ok: true, today: state });
}

/** DELETE: desfaz o check-in de hoje */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await prisma.challenge.findUnique({
    where: { id },
    select: { coupleId: true, couple: { select: { timezone: true } } },
  });
  if (!ch || !user.coupleId || ch.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });

  await prisma.checkIn.deleteMany({
    where: { challengeId: id, userId: user.id, day: today(ch.couple.timezone) },
  });
  return NextResponse.json({ ok: true });
}
