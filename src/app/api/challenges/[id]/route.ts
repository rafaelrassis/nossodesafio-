import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";

/** PATCH { reminderHour }: hora local do lembrete deste desafio (null = padrao 21h). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { id } = await ctx.params;

  const ch = await prisma.challenge.findUnique({ where: { id }, select: { coupleId: true } });
  if (!ch || !user.coupleId || ch.coupleId !== user.coupleId)
    return NextResponse.json({ error: "Nao encontrado" }, { status: 404 });

  const { reminderHour } = (await req.json()) as { reminderHour?: number | null };
  if (reminderHour !== null && (typeof reminderHour !== "number" || reminderHour < 0 || reminderHour > 23))
    return NextResponse.json({ error: "Hora invalida (0-23 ou null)" }, { status: 400 });

  await prisma.challenge.update({ where: { id }, data: { reminderHour } });
  return NextResponse.json({ ok: true });
}
