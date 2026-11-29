import { prisma } from "./prisma";
import { addDays, dayEndsAt, daysBetween, hourMinute, today } from "./day";

/** Regra do app: nao existe streak solo. O dia so conta com os dois dentro. */
export const MIN_MEMBERS = 2;
/** Hora padrao do lembrete quando o desafio nao define uma. */
export const DEFAULT_REMINDER_HOUR = 21;
/** Ganha 1 freeze a cada 15 dias de streak, ate o teto. */
const FREEZE_EVERY = 15;
const FREEZE_MAX = 3;

/**
 * Niveis do casal por dias completos acumulados. Dao o freeze inicial
 * do proximo desafio — e o motivo pro dia 31 existir.
 */
export const LEVELS = [
  { min: 0, label: "Bronze", freezes: 1 },
  { min: 30, label: "Prata", freezes: 2 },
  { min: 100, label: "Ouro", freezes: 2 },
  { min: 365, label: "Diamante", freezes: 3 },
] as const;

export function levelFor(totalDays: number) {
  let i = 0;
  for (let k = 0; k < LEVELS.length; k++) if (totalDays >= LEVELS[k].min) i = k;
  const next = LEVELS[i + 1];
  return {
    label: LEVELS[i].label,
    freezes: LEVELS[i].freezes,
    nextLabel: next?.label ?? null,
    nextAt: next?.min ?? null,
  };
}

/** Progressao do casal: o que sobrevive ao fim de um desafio. */
export async function coupleProgress(coupleId: string) {
  const [agg, challengesDone, reactions] = await Promise.all([
    prisma.challenge.aggregate({
      where: { coupleId },
      _sum: { completedDays: true },
      _max: { bestStreak: true },
    }),
    prisma.challenge.count({ where: { coupleId, status: "COMPLETED" } }),
    prisma.reaction.count({ where: { checkIn: { challenge: { coupleId } } } }),
  ]);

  const totalDays = agg._sum.completedDays ?? 0;
  const bestStreakEver = agg._max.bestStreak ?? 0;

  return {
    totalDays,
    bestStreakEver,
    challengesDone,
    reactions,
    // pontuacao do casal: dia junto vale muito, reciprocidade vale pouco mas conta
    score: totalDays * 10 + bestStreakEver * 5 + reactions,
    level: levelFor(totalDays),
  };
}

/** Numeros do fechamento de um desafio. */
export async function challengeSummary(challengeId: string) {
  const [checkIns, reactions] = await Promise.all([
    prisma.checkIn.count({ where: { challengeId } }),
    prisma.reaction.count({ where: { checkIn: { challengeId } } }),
  ]);
  return { checkIns, reactions };
}

/**
 * Nucleo do produto: a streak e COMPARTILHADA.
 * Um dia so conta se TODOS os membros do casal fizeram check-in nele
 * — e so se o casal tiver os dois membros.
 * Se um falhar, a streak zera (ou gasta um freeze, se houver).
 *
 * Idempotente: so apura dias fechados (ate ontem) e nunca reapura
 * o que ja passou por `lastResolvedDay`. Roda em transacao pra dois
 * GETs simultaneos nao apurarem o mesmo dia duas vezes.
 */
export async function resolveChallenge(challengeId: string) {
  return prisma.$transaction(async (tx) => {
    const ch = await tx.challenge.findUniqueOrThrow({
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

    const rows = await tx.checkIn.groupBy({
      by: ["day"],
      where: { challengeId, day: { gte: from, lte: to } },
      _count: { userId: true },
    });
    const byDay = new Map<string, number>(rows.map((r) => [r.day, r._count.userId]));

    // freeze nao e mais automatico: so vale o dia que o casal pediu
    const asked = await tx.freeze.findMany({
      where: { challengeId, day: { gte: from, lte: to } },
      select: { day: true },
    });
    const frozen = new Set<string>(asked.map((f: { day: string }) => f.day));

    let { currentStreak, bestStreak, completedDays, freezesLeft } = ch;

    for (const day of daysBetween(from, to)) {
      const done = byDay.get(day) ?? 0;
      const dayCounts = memberCount >= MIN_MEMBERS && done >= memberCount;

      if (dayCounts) {
        currentStreak += 1;
        completedDays += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
        if (currentStreak % FREEZE_EVERY === 0 && freezesLeft < FREEZE_MAX) freezesLeft += 1;
      } else if (frozen.has(day) && freezesLeft > 0 && currentStreak > 0) {
        freezesLeft -= 1; // congelado por escolha do casal: mantem a streak
      } else {
        currentStreak = 0;
      }
    }

    const status = to >= endDay ? "COMPLETED" : ch.status;

    return tx.challenge.update({
      where: { id: challengeId },
      data: { currentStreak, bestStreak, completedDays, freezesLeft, lastResolvedDay: to, status },
    });
  });
}

/** Estado do dia de hoje: quem bateu, a que hora, com que nota e que reacoes. */
export async function todayState(challengeId: string) {
  const ch = await prisma.challenge.findUniqueOrThrow({
    where: { id: challengeId },
    include: { couple: { select: { timezone: true, members: { select: { id: true, name: true } } } } },
  });

  const tz = ch.couple.timezone;
  const day = today(tz);
  const done = await prisma.checkIn.findMany({
    where: { challengeId, day },
    select: {
      id: true, userId: true, note: true, createdAt: true,
      reactions: { select: { emoji: true, userId: true } },
    },
  });
  type TodayCheckIn = {
    id: string; userId: string; note: string | null; createdAt: Date;
    reactions: { emoji: string; userId: string }[];
  };
  const byUser = new Map<string, TodayCheckIn>(done.map((c) => [c.userId, c]));

  const members = ch.couple.members.map((m) => {
    const c = byUser.get(m.id);
    return {
      ...m,
      checkedIn: !!c,
      checkInId: c?.id ?? null,
      at: c ? hourMinute(c.createdAt, tz) : null,
      note: c?.note ?? null,
      reactions: c?.reactions ?? [],
    };
  });

  const solo = members.length < MIN_MEMBERS;
  const allIn = members.every((m) => m.checkedIn);
  const frozen = !!(await prisma.freeze.findUnique({
    where: { challengeId_day: { challengeId, day } },
    select: { id: true },
  }));

  return {
    day,
    endsAt: dayEndsAt(day, tz),
    solo,
    frozen,
    members,
    dayComplete: !solo && allIn,
    atRisk: !solo && !allIn && ch.currentStreak > 0,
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
    counts: total >= MIN_MEMBERS && (byDay.get(day) ?? 0) >= total,
    isToday: day === todayKey,
  }));
}
