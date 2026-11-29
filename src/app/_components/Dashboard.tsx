"use client";

import { useCallback, useEffect, useState } from "react";
import { PREMIUM_PACKS, PRESETS } from "@/lib/presets";
import { EMOJIS } from "@/lib/reactions";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

type Reaction = { emoji: string; userId: string };
type Member = {
  id: string; name: string; checkedIn: boolean;
  checkInId: string | null; at: string | null; note: string | null; reactions: Reaction[];
};
type HistoryDay = { day: string; done: number; total: number; counts: boolean; isToday: boolean };
type WeekRow = { userId: string; checkIns: number };
type Level = { label: string; freezes: number; nextLabel: string | null; nextAt: number | null };
type Progress = {
  totalDays: number; bestStreakEver: number; challengesDone: number;
  reactions: number; level: Level;
};
type Challenge = {
  id: string;
  title: string;
  status: "ACTIVE" | "COMPLETED" | "FAILED";
  category: string;
  summary: { checkIns: number; reactions: number } | null;
  currentStreak: number;
  bestStreak: number;
  completedDays: number;
  durationDays: number;
  freezesLeft: number;
  reminderHour: number | null;
  today: {
    day: string; endsAt: string; solo: boolean; frozen: boolean;
    members: Member[]; dayComplete: boolean; atRisk: boolean;
  };
  history: HistoryDay[];
};
type Couple = {
  id: string; inviteCode: string; timezone: string;
  plan: "FREE" | "PREMIUM"; shareSlug: string | null;
  members: { id: string; name: string }[];
};
type User = { id: string; name: string; coupleId: string | null };

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [week, setWeek] = useState<WeekRow[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [timezones, setTimezones] = useState<string[]>([]);
  const [custom, setCustom] = useState({ title: "", durationDays: 30 });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const api = useCallback(
    (path: string, init: RequestInit = {}) =>
      fetch(path, { ...init, headers: { "content-type": "application/json", ...(init.headers ?? {}) } }),
    []
  );

  // sessao vem do cookie httpOnly — o cliente nao escolhe quem e
  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .finally(() => setLoading(false));
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    const c = await api("/api/couple").then((r) => r.json());
    setCouple(c.couple);
    setTimezones(c.timezones ?? []);
    if (c.couple) {
      const d = await api("/api/challenges").then((r) => r.json());
      setChallenges(d.challenges ?? []);
      setWeek(d.week ?? []);
      setProgress(d.progress ?? null);
    }
  }, [user, api]);

  useEffect(() => { refresh(); }, [refresh]);

  // contador de virada do dia
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // avisos ja ativos neste device?
  useEffect(() => {
    if (!user || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setPushOn(!!sub))
      .catch(() => setPushOn(false));
  }, [user]);

  async function run<T>(fn: () => Promise<T>) {
    setBusy(true);
    try { return await fn(); } finally { setBusy(false); }
  }

  async function enablePush() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return alert("Este navegador não suporta avisos.");
    if (!VAPID) return alert("Avisos ainda não configurados no servidor (chaves VAPID).");

    if ((await Notification.requestPermission()) !== "granted") return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64ToBytes(VAPID),
    });
    await api("/api/push/subscribe", { method: "POST", body: JSON.stringify(sub.toJSON()) });
    setPushOn(true);
  }

  if (loading) return <p>Carregando...</p>;

  // 1. quem e voce
  if (!user)
    return (
      <Form
        label="Seu primeiro nome"
        cta="Começar"
        busy={busy}
        onSubmit={(name) =>
          run(async () => {
            const { user: u } = await api("/api/users", {
              method: "POST",
              body: JSON.stringify({ name }),
            }).then((r) => r.json());
            setUser(u);
          })
        }
      />
    );

  // 2. criar ou entrar no casal
  if (!couple)
    return (
      <>
        <p style={{ fontSize: 14 }}>Oi, {user.name}. Vocês dois precisam estar na mesma dupla.</p>
        <button
          style={btn(false)}
          disabled={busy}
          onClick={() => run(async () => { await api("/api/couple", { method: "POST" }); refresh(); })}
        >
          Criar nossa dupla
        </button>
        <p style={{ textAlign: "center", color: "#999", fontSize: 13 }}>ou</p>
        <Form
          label="Código que seu par te mandou"
          cta="Entrar na dupla"
          upper
          busy={busy}
          onSubmit={(code) =>
            run(async () => {
              const res = await api("/api/couple/join", { method: "POST", body: JSON.stringify({ code }) });
              if (!res.ok) return alert((await res.json()).error);
              refresh();
            })
          }
        />
      </>
    );

  const alone = couple.members.length < 2;

  return (
    <>
      {alone && (
        <section style={{ ...card(false), background: "#fff7ed", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: 13, color: "#9a3412" }}>Mande este código pro seu par:</p>
          <p style={{ fontSize: 32, letterSpacing: 4, fontWeight: 700, margin: "8px 0" }}>{couple.inviteCode}</p>
          <button style={chip} onClick={() => navigator.clipboard.writeText(couple.inviteCode)}>Copiar</button>
        </section>
      )}

      {pushOn === false && (
        <button style={{ ...chip, width: "100%", marginBottom: 12, padding: 12 }} onClick={() => run(enablePush)}>
          🔔 Avisar quando meu par bater o dia
        </button>
      )}

      {progress && progress.totalDays > 0 && (
        <section style={{ ...card(false), display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 14 }}>
            <strong>{progress.level.label}</strong> · {progress.totalDays} dias juntos
          </span>
          <span style={{ fontSize: 12, color: "#888" }}>
            {progress.level.nextAt !== null
              ? `faltam ${progress.level.nextAt - progress.totalDays} pro ${progress.level.nextLabel}`
              : "nível máximo"}
          </span>
        </section>
      )}

      {challenges.map((c) => {
        // fechamento: o que o casal leva do desafio e o motivo do dia 31
        if (c.status !== "ACTIVE")
          return (
            <section key={c.id} style={{ ...card(false), background: "#fff7ed", borderColor: "#fed7aa" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <strong>🏆 {c.title}</strong>
                <span style={{ fontSize: 12, color: "#9a3412" }}>fechado</span>
              </div>
              <p style={{ fontSize: 13, color: "#666", margin: "6px 0" }}>
                {c.completedDays}/{c.durationDays} dias juntos · recorde {c.bestStreak}
                {c.summary ? ` · ${c.summary.reactions} reações` : ""}
              </p>
              <Heatmap days={c.history} />
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button
                  style={{ ...btn(false), marginBottom: 0 }}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("/api/challenges", {
                        method: "POST",
                        body: JSON.stringify({
                          title: c.title, category: c.category, durationDays: c.durationDays,
                        }),
                      });
                      await api(`/api/challenges/${c.id}/archive`, { method: "POST" });
                      refresh();
                    })
                  }
                >
                  Repetir
                </button>
                <button
                  style={{ ...btn(true), marginBottom: 0 }}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api(`/api/challenges/${c.id}/archive`, { method: "POST" });
                      refresh();
                    })
                  }
                >
                  Arquivar
                </button>
              </div>
            </section>
          );

        const me = c.today.members.find((m) => m.id === user.id);
        const partner = c.today.members.find((m) => m.id !== user.id);
        const myReaction = partner?.reactions.find((r) => r.userId === user.id)?.emoji ?? null;

        return (
          <section key={c.id} style={card(c.today.atRisk)}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <strong>{c.title}</strong>
              <span style={{ fontSize: 20 }}>🔥 {c.currentStreak}</span>
            </div>
            <p style={{ fontSize: 13, color: "#666", margin: "6px 0" }}>
              {c.completedDays}/{c.durationDays} dias · recorde {c.bestStreak}
              {c.freezesLeft > 0 && ` · ❄️ ${c.freezesLeft}`}
            </p>

            <div style={{ display: "flex", gap: 10, fontSize: 13, marginBottom: 10 }}>
              <span>
                {me?.checkedIn ? "✅" : "⬜"} você{me?.at ? ` ${me.at}` : ""}
                {me?.reactions.length ? ` ${me.reactions.map((r) => r.emoji).join("")}` : ""}
              </span>
              <span>
                {partner
                  ? `${partner.checkedIn ? "✅" : "⬜"} ${partner.name}${partner.at ? ` ${partner.at}` : ""}`
                  : "⏳ aguardando seu par"}
              </span>
            </div>

            {partner?.note && (
              <p style={{ fontSize: 13, background: "#f9fafb", borderRadius: 8, padding: "8px 10px", margin: "0 0 10px" }}>
                “{partner.note}”
              </p>
            )}

            {partner?.checkedIn && partner.checkInId && (
              <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    disabled={busy}
                    style={{ ...chip, background: myReaction === e ? "#ffe4e6" : "#fff" }}
                    onClick={() =>
                      run(async () => {
                        await api(`/api/checkins/${partner.checkInId}/reaction`, {
                          method: "POST",
                          body: JSON.stringify({ emoji: e }),
                        });
                        refresh();
                      })
                    }
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}

            {!me?.checkedIn && (
              <input
                value={notes[c.id] ?? ""}
                onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))}
                placeholder="como foi hoje? (opcional)"
                maxLength={280}
                style={{
                  width: "100%", padding: 10, fontSize: 14, marginBottom: 8,
                  borderRadius: 10, border: "1px solid #ddd", boxSizing: "border-box",
                }}
              />
            )}

            <button
              style={btn(!!me?.checkedIn)}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api(`/api/challenges/${c.id}/checkin`, {
                    method: me?.checkedIn ? "DELETE" : "POST",
                    body: me?.checkedIn ? undefined : JSON.stringify({ note: notes[c.id] ?? null }),
                  });
                  setNotes((n) => ({ ...n, [c.id]: "" }));
                  refresh();
                })
              }
            >
              {me?.checkedIn ? "Desfazer check-in" : "Bater o dia"}
            </button>

            {!c.today.dayComplete && !c.today.solo && (c.today.frozen || c.freezesLeft > 0) && (
              <button
                style={{ ...chip, width: "100%", marginBottom: 8, padding: 10 }}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const res = await api(`/api/challenges/${c.id}/freeze`, {
                      method: c.today.frozen ? "DELETE" : "POST",
                    });
                    if (!res.ok) alert((await res.json()).error);
                    refresh();
                  })
                }
              >
                {c.today.frozen ? "❄️ Dia congelado — desfazer" : `❄️ Usar nosso freeze hoje (${c.freezesLeft})`}
              </button>
            )}

            <Heatmap days={c.history} />

            {c.today.frozen ? (
              <p style={{ fontSize: 12, color: "#0369a1", margin: "8px 0 0" }}>
                Hoje está congelado: a streak fica de pé mesmo sem o check-in dos dois.
              </p>
            ) : c.today.solo ? (
              <p style={{ fontSize: 12, color: "#9a3412", margin: "8px 0 0" }}>
                Sozinho o dia não conta. Chame seu par com o código acima.
              </p>
            ) : partner?.checkedIn && !me?.checkedIn ? (
              <p style={{ fontSize: 13, color: "#c2410c", margin: "8px 0 0", fontWeight: 600 }}>
                {partner.name} bateu {partner.at} — falta você · {timeLeft(c.today.endsAt, now)} pra virar o dia
              </p>
            ) : me?.checkedIn && partner && !partner.checkedIn ? (
              <p style={{ fontSize: 12, color: "#666", margin: "8px 0 0" }}>
                Você já bateu. Falta {partner.name} · {timeLeft(c.today.endsAt, now)}
              </p>
            ) : c.today.dayComplete ? (
              <p style={{ fontSize: 12, color: "#15803d", margin: "8px 0 0" }}>
                Dia fechado pelos dois. 🔥
              </p>
            ) : c.today.atRisk ? (
              <p style={{ fontSize: 12, color: "#c2410c", margin: "8px 0 0" }}>
                A streak de {c.currentStreak} dias cai se vocês não baterem hoje
                {c.freezesLeft > 0 ? " — ou usem o freeze." : "."}
              </p>
            ) : null}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <label style={{ fontSize: 12, color: "#888" }}>
                lembrete{" "}
                <select
                  value={c.reminderHour ?? 21}
                  disabled={busy}
                  onChange={(e) =>
                    run(async () => {
                      await api(`/api/challenges/${c.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ reminderHour: Number(e.target.value) }),
                      });
                      refresh();
                    })
                  }
                  style={{ fontSize: 12, padding: "2px 4px", borderRadius: 6, border: "1px solid #ddd" }}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>{String(h).padStart(2, "0")}h</option>
                  ))}
                </select>
              </label>
              <button
                style={{ fontSize: 12, color: "#999", background: "none", border: "none", cursor: "pointer", padding: 0 }}
                disabled={busy}
                onClick={() => {
                  if (!confirm(`Encerrar "${c.title}"? A streak atual é perdida.`)) return;
                  run(async () => {
                    await api(`/api/challenges/${c.id}/abandon`, { method: "POST" });
                    refresh();
                  });
                }}
              >
                encerrar
              </button>
            </div>
          </section>
        );
      })}

      {!alone && week.length > 0 && challenges.length > 0 && (
        <section style={card(false)}>
          <strong style={{ fontSize: 14 }}>Esta semana</strong>
          <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 13 }}>
            {couple.members.map((m) => (
              <span key={m.id}>
                {m.id === user.id ? "você" : m.name}:{" "}
                <strong>{week.find((w) => w.userId === m.id)?.checkIns ?? 0}</strong> check-ins
              </span>
            ))}
          </div>
        </section>
      )}

      {progress && progress.challengesDone > 0 && (
        <p style={{ fontSize: 12, color: "#888", marginTop: 16 }}>
          {progress.challengesDone} desafio{progress.challengesDone > 1 ? "s" : ""} concluído
          {progress.challengesDone > 1 ? "s" : ""} · melhor streak {progress.bestStreakEver} dias ·{" "}
          {progress.reactions} reações trocadas
        </p>
      )}

      <h2 style={{ fontSize: 16, marginTop: 28 }}>Começar um desafio</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {PRESETS.map((p) => (
          <button
            key={p.title}
            style={chip}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("/api/challenges", {
                  method: "POST",
                  body: JSON.stringify({ title: p.title, durationDays: p.durationDays, category: p.category }),
                });
                refresh();
              })
            }
          >
            {p.title} · {p.durationDays}d
          </button>
        ))}
      </div>

      <form
        style={{ display: "flex", gap: 8, marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!custom.title.trim()) return;
          run(async () => {
            await api("/api/challenges", {
              method: "POST",
              body: JSON.stringify({ ...custom, title: custom.title.trim(), category: "CUSTOM" }),
            });
            setCustom({ title: "", durationDays: 30 });
            refresh();
          });
        }}
      >
        <input
          value={custom.title}
          onChange={(e) => setCustom((v) => ({ ...v, title: e.target.value }))}
          placeholder="ou crie o seu..."
          maxLength={80}
          style={{ flex: 1, padding: 10, fontSize: 14, borderRadius: 10, border: "1px solid #ddd" }}
        />
        <select
          value={custom.durationDays}
          onChange={(e) => setCustom((v) => ({ ...v, durationDays: Number(e.target.value) }))}
          style={{ padding: 10, fontSize: 14, borderRadius: 10, border: "1px solid #ddd" }}
        >
          {[7, 14, 21, 30, 60, 90].map((d) => (
            <option key={d} value={d}>{d}d</option>
          ))}
        </select>
        <button type="submit" disabled={busy || !custom.title.trim()} style={{ ...chip, fontWeight: 600 }}>
          criar
        </button>
      </form>

      <h2 style={{ fontSize: 16, marginTop: 28 }}>
        Pacotes {couple.plan === "FREE" && <span style={{ fontSize: 12, color: "#999" }}>· 🔒 pagos</span>}
      </h2>
      {PREMIUM_PACKS.map((pack) => (
        <section key={pack.name} style={{ ...card(false), padding: 12 }}>
          <strong style={{ fontSize: 14 }}>{pack.name}</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {pack.presets.map((pr) => (
              <button
                key={pr.title}
                style={{ ...chip, opacity: couple.plan === "FREE" ? 0.6 : 1 }}
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const res = await api("/api/challenges", {
                      method: "POST",
                      body: JSON.stringify({
                        title: pr.title, category: pr.category, durationDays: pr.durationDays,
                      }),
                    });
                    if (res.status === 402) {
                      const b = await api("/api/billing/checkout", { method: "POST" }).then((r) => r.json());
                      return alert(b.detail ?? "Pacote pago.");
                    }
                    refresh();
                  })
                }
              >
                {couple.plan === "FREE" ? "🔒 " : ""}{pr.title} · {pr.durationDays}d
              </button>
            ))}
          </div>
        </section>
      ))}

      <section style={{ ...card(false), marginTop: 24 }}>
        <strong style={{ fontSize: 14 }}>Ajustes</strong>

        <label style={{ display: "block", fontSize: 13, color: "#666", marginTop: 12 }}>
          Fuso da dupla (define quando o dia vira)
          <select
            value={couple.timezone}
            disabled={busy}
            onChange={(e) =>
              run(async () => {
                if (!confirm("Mudar o fuso altera quando o dia vira. Confirmar?")) return;
                await api("/api/couple", { method: "PATCH", body: JSON.stringify({ timezone: e.target.value }) });
                refresh();
              })
            }
            style={{ display: "block", width: "100%", padding: 10, marginTop: 6, borderRadius: 10, border: "1px solid #ddd" }}
          >
            {(timezones.length ? timezones : [couple.timezone]).map((tz) => (
              <option key={tz} value={tz}>{tz}</option>
            ))}
          </select>
        </label>

        <div style={{ marginTop: 14 }}>
          <p style={{ fontSize: 13, color: "#666", margin: "0 0 6px" }}>
            Cartão público (só números: nível, dias, recorde — sem nomes nem notas)
          </p>
          {couple.shareSlug ? (
            <>
              <input
                readOnly
                value={`${typeof location !== "undefined" ? location.origin : ""}/d/${couple.shareSlug}`}
                onFocus={(e) => e.currentTarget.select()}
                style={{ width: "100%", padding: 10, fontSize: 13, borderRadius: 10, border: "1px solid #ddd", boxSizing: "border-box" }}
              />
              <button
                style={{ ...chip, marginTop: 8 }}
                disabled={busy}
                onClick={() => run(async () => { await api("/api/couple/share", { method: "DELETE" }); refresh(); })}
              >
                desligar link
              </button>
            </>
          ) : (
            <button
              style={{ ...chip }}
              disabled={busy}
              onClick={() => run(async () => { await api("/api/couple/share", { method: "POST" }); refresh(); })}
            >
              gerar link público
            </button>
          )}
        </div>
      </section>

      <p style={{ marginTop: 20, display: "flex", gap: 16 }}>
        <a href="/historico" style={{ fontSize: 13, color: "#e11d48" }}>Nossos recordes →</a>
        <button
          style={{ color: "#999", border: "none", background: "none", padding: 0, fontSize: 12, cursor: "pointer" }}
          onClick={() =>
            run(async () => {
              await api("/api/me", { method: "DELETE" });
              location.reload();
            })
          }
        >
          sair deste device
        </button>
      </p>
    </>
  );
}

function base64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function timeLeft(endsAt: string, now: number): string {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return "acabando";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}

function Heatmap({ days }: { days: HistoryDay[] }) {
  if (!days.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 3, margin: "10px 0 2px" }}>
      {days.map((d) => (
        <span
          key={d.day}
          title={`${d.day} — ${d.done}/${d.total}`}
          style={{
            width: 13, height: 13, borderRadius: 3,
            background: d.counts ? "#e11d48" : d.done > 0 ? "#fbcfe8" : "#f1f1f1",
            outline: d.isToday ? "2px solid #9ca3af" : undefined,
            outlineOffset: 1,
          }}
        />
      ))}
    </div>
  );
}

function Form({
  label, cta, onSubmit, busy, upper,
}: { label: string; cta: string; onSubmit: (v: string) => void; busy: boolean; upper?: boolean }) {
  const [v, setV] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim()); }}>
      <label style={{ fontSize: 13, color: "#666" }}>{label}</label>
      <input
        value={v}
        onChange={(e) => setV(upper ? e.target.value.toUpperCase() : e.target.value)}
        style={{
          width: "100%", padding: 12, fontSize: 16, marginTop: 6, marginBottom: 10,
          borderRadius: 10, border: "1px solid #ddd", boxSizing: "border-box",
          letterSpacing: upper ? 3 : undefined, textAlign: upper ? "center" : "left",
        }}
      />
      <button type="submit" style={btn(false)} disabled={busy || !v.trim()}>{cta}</button>
    </form>
  );
}

const card = (atRisk: boolean): React.CSSProperties => ({
  background: "#fff",
  border: `1px solid ${atRisk ? "#fdba74" : "#eee"}`,
  borderRadius: 14, padding: 16, marginBottom: 12,
});
const btn = (done: boolean): React.CSSProperties => ({
  width: "100%", padding: 13, borderRadius: 10, border: "none",
  fontSize: 15, fontWeight: 600, cursor: "pointer", marginBottom: 8,
  background: done ? "#eee" : "#e11d48", color: done ? "#555" : "#fff",
});
const chip: React.CSSProperties = {
  padding: "8px 12px", borderRadius: 999, border: "1px solid #ddd",
  background: "#fff", fontSize: 13, cursor: "pointer",
};
