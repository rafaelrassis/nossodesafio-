"use client";

import { useCallback, useEffect, useState } from "react";
import { PRESETS } from "@/lib/presets";

type Member = { id: string; name: string; checkedIn: boolean; at: string | null };
type HistoryDay = { day: string; done: number; total: number; counts: boolean; isToday: boolean };
type WeekRow = { userId: string; checkIns: number };
type Challenge = {
  id: string;
  title: string;
  currentStreak: number;
  bestStreak: number;
  completedDays: number;
  durationDays: number;
  freezesLeft: number;
  today: {
    day: string; endsAt: string; solo: boolean;
    members: Member[]; dayComplete: boolean; atRisk: boolean;
  };
  history: HistoryDay[];
};
type Couple = { id: string; inviteCode: string; members: { id: string; name: string }[] };
type User = { id: string; name: string; coupleId: string | null };

const KEY = "nossodesafio.userId";

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [week, setWeek] = useState<WeekRow[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const api = useCallback(
    (path: string, init: RequestInit = {}) =>
      fetch(path, {
        ...init,
        headers: { "content-type": "application/json", "x-user-id": user?.id ?? "", ...(init.headers ?? {}) },
      }),
    [user?.id]
  );

  // sessao local
  useEffect(() => {
    const id = localStorage.getItem(KEY);
    if (!id) return setLoading(false);
    fetch(`/api/users?id=${id}`)
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .finally(() => setLoading(false));
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    const c = await api("/api/couple").then((r) => r.json());
    setCouple(c.couple);
    if (c.couple) {
      const d = await api("/api/challenges").then((r) => r.json());
      setChallenges(d.challenges ?? []);
      setWeek(d.week ?? []);
    }
  }, [user, api]);

  useEffect(() => { refresh(); }, [refresh]);

  // contador de virada do dia
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  async function run<T>(fn: () => Promise<T>) {
    setBusy(true);
    try { return await fn(); } finally { setBusy(false); }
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
            const { user } = await fetch("/api/users", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ name }),
            }).then((r) => r.json());
            localStorage.setItem(KEY, user.id);
            setUser({ ...user, coupleId: null });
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

      {challenges.map((c) => {
        const me = c.today.members.find((m) => m.id === user.id);
        const partner = c.today.members.find((m) => m.id !== user.id);
        return (
          <section key={c.id} style={card(c.today.atRisk)}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <strong>{c.title}</strong>
              <span style={{ fontSize: 20 }}>🔥 {c.currentStreak}</span>
            </div>
            <p style={{ fontSize: 13, color: "#666", margin: "6px 0" }}>
              {c.completedDays}/{c.durationDays} dias · recorde {c.bestStreak}
              {c.freezesLeft > 0 && " · ❄️ 1 freeze"}
            </p>
            <div style={{ display: "flex", gap: 10, fontSize: 13, marginBottom: 10 }}>
              <span>{me?.checkedIn ? "✅" : "⬜"} você{me?.at ? ` ${me.at}` : ""}</span>
              <span>
                {partner
                  ? `${partner.checkedIn ? "✅" : "⬜"} ${partner.name}${partner.at ? ` ${partner.at}` : ""}`
                  : "⏳ aguardando seu par"}
              </span>
            </div>
            <button
              style={btn(!!me?.checkedIn)}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api(`/api/challenges/${c.id}/checkin`, {
                    method: me?.checkedIn ? "DELETE" : "POST",
                    body: me?.checkedIn ? undefined : "{}",
                  });
                  refresh();
                })
              }
            >
              {me?.checkedIn ? "Desfazer check-in" : "Bater o dia"}
            </button>
            <Heatmap days={c.history} />
            {c.today.solo ? (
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
            ) : c.today.atRisk ? (
              <p style={{ fontSize: 12, color: "#c2410c", margin: "8px 0 0" }}>
                A streak de {c.currentStreak} dias cai se vocês não baterem hoje.
              </p>
            ) : null}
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
    </>
  );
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
