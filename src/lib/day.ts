/** Dia local no formato YYYY-MM-DD. Guardamos string, nao Date: zero bug de fuso. */
export function dayKey(date: Date, timezone = "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function today(timezone?: string): string {
  return dayKey(new Date(), timezone);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  while (cur <= to) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function weekStart(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0 = domingo
  return addDays(day, -((dow + 6) % 7)); // segunda
}

function tzOffsetMinutes(at: Date, timezone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, hour12: false,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    })
      .formatToParts(at)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value])
  ) as Record<string, string>;

  const asUTC = Date.UTC(
    +parts.year, +parts.month - 1, +parts.day,
    +parts.hour % 24, +parts.minute, +parts.second
  );
  return (asUTC - at.getTime()) / 60000;
}

/** Instante real (ISO) em que o dia local termina — base do contador de virada. */
export function dayEndsAt(day: string, timezone = "America/Sao_Paulo"): string {
  const wall = new Date(`${addDays(day, 1)}T00:00:00Z`);
  return new Date(wall.getTime() - tzOffsetMinutes(wall, timezone) * 60000).toISOString();
}

/** HH:MM do instante no fuso do casal. */
export function hourMinute(at: Date, timezone = "America/Sao_Paulo"): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(at);
}

/** Hora local (0-23) no fuso do casal — usada pelo cron de lembrete. */
export function localHour(timezone = "America/Sao_Paulo", at = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hour12: false }).format(at)
  ) % 24;
}
