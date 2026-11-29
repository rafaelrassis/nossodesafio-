import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { todayState } from "@/lib/streak";
import { today } from "@/lib/day";

/** POST: check-in de hoje. Idempotente — o unique no schema barra duplicata. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;

  const challenge = await prisma.challenge.findUnique({
    where: { id },
    select: { coupleId: true, status: true, couple: { select: { timezone: true } } },
  });
  if (!challenge || challenge.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });
  if (challenge.status !== "ACTIVE")
    return NextResponse.json({ error: "Desafio encerrado" }, { status: 409 });

  const day = today(challenge.couple.timezone);
  const { note } = await req.json().catch(() => ({ note: null }));

  await prisma.checkIn.upsert({
    where: { challengeId_userId_day: { challengeId: id, userId: user.id, day } },
    create: { challengeId: id, userId: user.id, day, note: note ?? null },
    update: { note: note ?? null },
  });

  return NextResponse.json({ ok: true, today: await todayState(id) });
}

/** DELETE: desfaz o check-in de hoje */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;
  const ch = await prisma.challenge.findUnique({
    where: { id },
    select: { coupleId: true, couple: { select: { timezone: true } } },
  });
  if (!ch || ch.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });

  await prisma.checkIn.deleteMany({
    where: { challengeId: id, userId: user.id, day: today(ch.couple.timezone) },
  });
  return NextResponse.json({ ok: true });
}
