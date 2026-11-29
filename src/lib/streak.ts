import { prisma } from "./prisma";
import { addDays, daysBetween, today } from "./day";

/**
 * Nucleo do produto: a streak e COMPARTILHADA.
 * Um dia so conta se TODOS os membros do casal fizeram check-in nele.
 * Se um falhar, a streak zera (ou gasta um freeze, se houver).
 *
 * Idempotente: so apura dias fechados (ate ontem) e nunca reapura
 * o que ja passou por `lastResolvedDay`.
 */
export async function resolveChallenge(challengeId: string) {
  const ch = await prisma.challenge.findUniqueOrThrow({
    where: { id: challengeId },
    include: { couple: { select: { timezone: true, members: { select: { id: true } } } } },
  });

  if (ch.status !== "ACTIVE") return ch;

  const tz = ch.couple.timezone;
  const memberCount = ch.couple.members.length;
  const todayKey = today(tz);
  const yesterday = addDays(todayKey, -1);
  const endDay = addDays(ch.startDay, ch.durationDays - 1);

  const from = ch.lastResolvedDay ? addDays(ch.lastResolvedDay, 1) : ch.startDay;
  const to = yesterday < endDay ? yesterday : endDay;
  if (from > to) return ch;

  const rows = await prisma.checkIn.groupBy({
    by: ["day"],
    where: { challengeId, day: { gte: from, lte: to } },
    _count: { userId: true },
  });
  const byDay = new Map(rows.map((r) => [r.day, r._count.userId]));

  let { currentStreak, bestStreak, completedDays, freezesLeft } = ch;

  for (const day of daysBetween(from, to)) {
    const done = byDay.get(day) ?? 0;
    const bothIn = memberCount > 0 && done >= memberCount;

    if (bothIn) {
      currentStreak += 1;
      completedDays += 1;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else if (freezesLeft > 0 && currentStreak > 0) {
      freezesLeft -= 1; // congela: mantem a streak, nao conta o dia
    } else {
      currentStreak = 0;
    }
  }

  const status = to >= endDay ? "COMPLETED" : ch.status;

  return prisma.challenge.update({
    where: { id: challengeId },
    data: { currentStreak, bestStreak, completedDays, freezesLeft, lastResolvedDay: to, status },
  });
}

/** Estado do dia de hoje: quem ja bateu e quem esta devendo. */
export async function todayState(challengeId: string) {
  const ch = await prisma.challenge.findUniqueOrThrow({
    where: { id: challengeId },
    include: { couple: { select: { timezone: true, members: { select: { id: true, name: true } } } } },
  });
  const day = today(ch.couple.timezone);
  const done = await prisma.checkIn.findMany({
    where: { challengeId, day },
    select: { userId: true },
  });
  const doneIds = new Set(done.map((c) => c.userId));

  return {
    day,
    members: ch.couple.members.map((m) => ({ ...m, checkedIn: doneIds.has(m.id) })),
    dayComplete: ch.couple.members.every((m) => doneIds.has(m.id)),
    atRisk: !ch.couple.members.every((m) => doneIds.has(m.id)) && ch.currentStreak > 0,
  };
}

/** Placar da semana: check-ins por pessoa desde segunda. */
export async function weekScore(coupleId: string, fromDay: string) {
  const rows = await prisma.checkIn.groupBy({
    by: ["userId"],
    where: { day: { gte: fromDay }, challenge: { coupleId } },
    _count: { id: true },
  });
  return rows.map((r) => ({ userId: r.userId, checkIns: r._count.id }));
}

/** Historico do desafio por dia: quantos bateram de quantos. Base do heatmap. */
export async function challengeHistory(challengeId: string) {
  const ch = await prisma.challenge.findUniqueOrThrow({
    where: { id: challengeId },
    include: { couple: { select: { timezone: true, members: { select: { id: true } } } } },
  });

  const total = ch.couple.members.length;
  const todayKey = today(ch.couple.timezone);
  const endDay = addDays(ch.startDay, ch.durationDays - 1);
  const to = todayKey < endDay ? todayKey : endDay;
  if (ch.startDay > to) return [];

  const rows = await prisma.checkIn.groupBy({
    by: ["day"],
    where: { challengeId, day: { gte: ch.startDay, lte: to } },
    _count: { userId: true },
  });
  const byDay = new Map(rows.map((r) => [r.day, r._count.userId]));

  return daysBetween(ch.startDay, to).map((day) => ({
    day,
    done: byDay.get(day) ?? 0,
    total,
    isToday: day === todayKey,
  }));
}
