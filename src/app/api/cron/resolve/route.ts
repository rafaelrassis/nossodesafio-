import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveChallenge } from "@/lib/streak";
import { sendTo } from "@/lib/push";

/** Vercel manda Authorization: Bearer $CRON_SECRET. Sem isso, 401. */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Apura os dias fechados de todo desafio ativo, de madrugada.
 * Sem isso a streak so quebra quando alguem abre o app.
 */
export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Nao autorizado" }, { status: 401 });

  const list = await prisma.challenge.findMany({
    where: { status: "ACTIVE" },
    select: {
      id: true, title: true, currentStreak: true,
      couple: { select: { members: { select: { id: true } } } },
    },
  });

  let resolved = 0;
  let broken = 0;

  for (const ch of list) {
    const after = await resolveChallenge(ch.id);
    resolved += 1;

    if (ch.currentStreak > 0 && after.currentStreak === 0) {
      broken += 1;
      await sendTo(ch.couple.members.map((m) => m.id), {
        title: "A streak caiu 💔",
        body: `${ch.title}: ${ch.currentStreak} dias perdidos. Comecem de novo hoje.`,
        tag: `broken-${ch.id}`,
        url: "/",
        challengeId: ch.id,
      });
    }
  }

  return NextResponse.json({ resolved, broken });
}
