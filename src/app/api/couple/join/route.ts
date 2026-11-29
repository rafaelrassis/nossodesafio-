import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

/** POST { code }: entra no casal pelo codigo de convite */
export async function POST(req: Request) {
  const user = await requireUser();
  if (user.coupleId) return NextResponse.json({ error: "Ja tem casal" }, { status: 409 });

  const { code } = (await req.json()) as { code?: string };
  if (!code) return NextResponse.json({ error: "Codigo obrigatorio" }, { status: 400 });

  const couple = await prisma.couple.findUnique({
    where: { inviteCode: code.trim().toUpperCase() },
    include: { members: { select: { id: true } } },
  });
  if (!couple) return NextResponse.json({ error: "Codigo invalido" }, { status: 404 });
  if (couple.members.length >= 2) return NextResponse.json({ error: "Casal cheio" }, { status: 409 });

  await prisma.user.update({ where: { id: user.id }, data: { coupleId: couple.id } });
  return NextResponse.json({ coupleId: couple.id });
}
