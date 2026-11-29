import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { todayState } from "@/lib/streak";
import { today } from "@/lib/day";
import { sendTo } from "@/lib/push";

async function load(id: string, coupleId: string | null) {
  const ch = await prisma.challenge.findUnique({
    where: { id },
    select: {
      title: true, coupleId: true, status: true, freezesLeft: true,
      couple: { select: { timezone: true, members: { select: { id: true } } } },
    },
  });
  if (!ch || !coupleId || ch.coupleId !== coupleId) return null;
  return ch;
}

/** POST: usa o freeze do casal no dia de hoje. Decisao conjunta, nao automatica. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await load(id, user.coupleId);
  if (!ch) return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });
  if (ch.status !== "ACTIVE")
    return NextResponse.json({ error: "Desafio encerrado" }, { status: 409 });
  if (ch.freezesLeft < 1)
    return NextResponse.json({ error: "Sem freeze sobrando" }, { status: 409 });

  const day = today(ch.couple.timezone);
  await prisma.freeze.upsert({
    where: { challengeId_day: { challengeId: id, day } },
    create: { challengeId: id, day, requestedById: user.id },
    update: {},
  });

  await sendTo(
    ch.couple.members.map((m) => m.id).filter((mid) => mid !== user.id),
    {
      title: `${user.name} usou o freeze de hoje ❄️`,
      body: `${ch.title}: a streak fica de pé mesmo sem o check-in.`,
      tag: `freeze-${id}`,
      url: "/",
    }
  );

  return NextResponse.json({ ok: true, today: await todayState(id) });
}

/** DELETE: desiste do freeze enquanto o dia nao virou. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await load(id, user.coupleId);
  if (!ch) return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });

  await prisma.freeze.deleteMany({ where: { challengeId: id, day: today(ch.couple.timezone) } });
  return NextResponse.json({ ok: true, today: await todayState(id) });
}
