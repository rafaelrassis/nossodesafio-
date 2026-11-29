import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";
import { challengeSummary, coupleProgress } from "@/lib/streak";

/** GET: tudo que o casal ja fechou, arquivados inclusive. Base da tela de recordes. */
export async function GET() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ challenges: [], progress: null });

  const list = await prisma.challenge.findMany({
    where: { coupleId: user.coupleId, status: { not: "ACTIVE" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, status: true, durationDays: true,
      completedDays: true, bestStreak: true, startDay: true, archivedAt: true,
    },
  });

  const challenges = await Promise.all(
    list.map(async (ch) => ({ ...ch, summary: await challengeSummary(ch.id) }))
  );

  return NextResponse.json({ challenges, progress: await coupleProgress(user.coupleId) });
}
