import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";

/** POST: tira o desafio da tela. Mantem o historico — os dias contam no nivel. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await prisma.challenge.findUnique({ where: { id }, select: { coupleId: true } });
  if (!ch || !user.coupleId || ch.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });

  await prisma.challenge.update({ where: { id }, data: { archivedAt: new Date() } });
  return NextResponse.json({ ok: true });
}
