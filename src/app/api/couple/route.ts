import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { generateInviteCode } from "@/lib/invite";

/** GET: meu casal + codigo de convite */
export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ couple: null });

  const couple = await prisma.couple.findUnique({
    where: { id: user.coupleId },
    include: { members: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ couple });
}

/** POST: cria o casal e gera o codigo de convite */
export async function POST() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (user.coupleId) return NextResponse.json({ error: "Ja tem casal" }, { status: 409 });

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const couple = await prisma.couple.create({
        data: { inviteCode: generateInviteCode(), members: { connect: { id: user.id } } },
        include: { members: { select: { id: true, name: true } } },
      });
      return NextResponse.json({ couple }, { status: 201 });
    } catch {
      continue; // colisao de codigo: tenta de novo
    }
  }
  return NextResponse.json({ error: "Falha ao gerar codigo" }, { status: 500 });
}
