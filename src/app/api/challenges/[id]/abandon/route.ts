import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { sendTo } from "@/lib/push";

/** POST: encerra o desafio antes do fim. Vira FAILED e cai na tela de fechamento. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await prisma.challenge.findUnique({
    where: { id },
    select: {
      title: true, coupleId: true, status: true,
      couple: { select: { members: { select: { id: true } } } },
    },
  });
  if (!ch || !user.coupleId || ch.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });
  if (ch.status !== "ACTIVE")
    return NextResponse.json({ error: "Ja encerrado" }, { status: 409 });

  await prisma.challenge.update({ where: { id }, data: { status: "FAILED" } });

  await sendTo(
    ch.couple.members.map((m) => m.id).filter((mid) => mid !== user.id),
    { title: "Desafio encerrado", body: `${user.name} encerrou "${ch.title}".`, tag: `abandon-${id}`, url: "/" }
  );

  return NextResponse.json({ ok: true });
}
