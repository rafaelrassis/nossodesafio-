import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";

type Body = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

/** Registra este device pra receber o aviso "seu par bateu". */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { endpoint, keys } = (await req.json()) as Body;
  if (!endpoint || !keys?.p256dh || !keys.auth)
    return NextResponse.json({ error: "Subscription invalida" }, { status: 400 });

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, p256dh: keys.p256dh, auth: keys.auth, userId: user.id },
    update: { p256dh: keys.p256dh, auth: keys.auth, userId: user.id },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** Desativa os avisos deste device. */
export async function DELETE(req: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();

  const { endpoint } = (await req.json().catch(() => ({}))) as Body;
  if (!endpoint) return NextResponse.json({ error: "Endpoint obrigatorio" }, { status: 400 });

  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  return NextResponse.json({ ok: true });
}
