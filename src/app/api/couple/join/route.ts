import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { MIN_MEMBERS } from "@/lib/streak";
import { sendTo } from "@/lib/push";

/** POST { code }: entra no casal pelo codigo de convite */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (user.coupleId) return NextResponse.json({ error: "Ja tem casal" }, { status: 409 });

  const { code } = (await req.json()) as { code?: string };
  if (!code) return NextResponse.json({ error: "Codigo obrigatorio" }, { status: 400 });

  const couple = await prisma.couple.findUnique({
    where: { inviteCode: code.trim().toUpperCase() },
    include: { members: { select: { id: true } } },
  });
  if (!couple) return NextResponse.json({ error: "Codigo invalido" }, { status: 404 });
  if (couple.members.length >= MIN_MEMBERS)
    return NextResponse.json({ error: "Casal cheio" }, { status: 409 });

  await prisma.user.update({ where: { id: user.id }, data: { coupleId: couple.id } });

  await sendTo(couple.members.map((m) => m.id), {
    title: "Seu par entrou 🎉",
    body: `${user.name} entrou na dupla. A streak começa quando os dois baterem o dia.`,
    tag: "join",
  });

  return NextResponse.json({ coupleId: couple.id });
}
