import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { sendTo } from "@/lib/push";

export const EMOJIS = ["🔥", "❤️", "👏"] as const;

/** POST { emoji }: reage ao check-in do par. Toca de novo no mesmo emoji = desfaz. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const { emoji } = (await req.json()) as { emoji?: string };
  if (!emoji || !EMOJIS.includes(emoji as (typeof EMOJIS)[number]))
    return NextResponse.json({ error: "Emoji invalido" }, { status: 400 });

  const checkIn = await prisma.checkIn.findUnique({
    where: { id },
    select: { userId: true, challenge: { select: { coupleId: true, title: true } } },
  });
  if (!checkIn || !user.coupleId || checkIn.challenge.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });
  if (checkIn.userId === user.id)
    return NextResponse.json({ error: "Reaja ao check-in do seu par" }, { status: 400 });

  const existing = await prisma.reaction.findUnique({
    where: { checkInId_userId: { checkInId: id, userId: user.id } },
  });

  if (existing?.emoji === emoji) {
    await prisma.reaction.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, emoji: null });
  }

  await prisma.reaction.upsert({
    where: { checkInId_userId: { checkInId: id, userId: user.id } },
    create: { checkInId: id, userId: user.id, emoji },
    update: { emoji },
  });

  await sendTo([checkIn.userId], {
    title: `${user.name} reagiu ${emoji}`,
    body: checkIn.challenge.title,
    tag: `reaction-${id}`,
    url: "/",
  });

  return NextResponse.json({ ok: true, emoji });
}
