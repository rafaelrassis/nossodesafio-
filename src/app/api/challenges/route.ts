import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import {
  challengeHistory, challengeSummary, coupleProgress,
  resolveChallenge, todayState, weekScore,
} from "@/lib/streak";
import { today, weekStart } from "@/lib/day";
import { isPremiumTitle } from "@/lib/presets";

/** GET: desafios do casal, com streak apurada e estado de hoje */
export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ challenges: [], week: [] });

  const list = await prisma.challenge.findMany({
    where: { coupleId: user.coupleId, archivedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  const challenges = await Promise.all(
    list.map(async ({ id }) => {
      const ch = await resolveChallenge(id); // apura dias fechados na leitura
      return {
        ...ch,
        today: await todayState(id),
        history: await challengeHistory(id),
        summary: ch.status === "COMPLETED" ? await challengeSummary(id) : null,
      };
    })
  );

  const tz = user.couple?.timezone;
  return NextResponse.json({
    challenges,
    week: await weekScore(user.coupleId, weekStart(today(tz))),
    progress: await coupleProgress(user.coupleId),
  });
}

/** POST: cria desafio */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ error: "Sem casal" }, { status: 400 });

  const body = await req.json();
  if (!body.title) return NextResponse.json({ error: "Titulo obrigatorio" }, { status: 400 });

  // gating no servidor: o cliente nao decide o plano
  if (isPremiumTitle(body.title) && user.couple?.plan !== "PREMIUM")
    return NextResponse.json({ error: "Pacote pago", upgrade: true }, { status: 402 });

  const title = String(body.title).trim().slice(0, 80);
  const durationDays = Math.min(Math.max(Number(body.durationDays) || 30, 1), 365);

  // o freeze inicial e o que o casal carrega de um desafio pro outro
  const { level } = await coupleProgress(user.coupleId);

  const challenge = await prisma.challenge.create({
    data: {
      coupleId: user.coupleId,
      freezesLeft: level.freezes,
      title,
      description: body.description ?? null,
      category: body.category ?? "CUSTOM",
      durationDays,
      startDay: body.startDay ?? today(user.couple?.timezone),
    },
  });
  return NextResponse.json({ challenge }, { status: 201 });
}
