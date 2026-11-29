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
  return NextResponse.json({ couple, timezones: TIMEZONES });
}

const TIMEZONES = [
  "America/Sao_Paulo", "America/Manaus", "America/Belem", "America/Fortaleza",
  "America/Rio_Branco", "America/Noronha", "America/New_York", "America/Los_Angeles",
  "Europe/Lisbon", "Europe/London", "Europe/Madrid", "UTC",
];

/** PATCH { timezone }: o fuso define quando o dia vira pros dois. */
export async function PATCH(req: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ error: "Sem casal" }, { status: 400 });

  const { timezone } = (await req.json()) as { timezone?: string };
  if (!timezone || !TIMEZONES.includes(timezone))
    return NextResponse.json({ error: "Fuso nao suportado", options: TIMEZONES }, { status: 400 });

  await prisma.couple.update({ where: { id: user.coupleId }, data: { timezone } });
  return NextResponse.json({ ok: true, timezone, options: TIMEZONES });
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
