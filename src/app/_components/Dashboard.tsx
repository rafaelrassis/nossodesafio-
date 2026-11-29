"use client";

import { useEffect, useState } from "react";
import { PRESETS } from "@/lib/presets";

type Member = { id: string; name: string; checkedIn: boolean };
type Challenge = {
  id: string;
  title: string;
  currentStreak: number;
  bestStreak: number;
  completedDays: number;
  durationDays: number;
  freezesLeft: number;
  status: string;
  today: { day: string; members: Member[]; dayComplete: boolean; atRisk: boolean };
};

// STUB: substituir por sessao real
const userId = typeof window !== "undefined" ? localStorage.getItem("userId") ?? "" : "";
const authed = (init: RequestInit = {}) => ({
  ...init,
  headers: { "content-type": "application/json", "x-user-id": userId, ...(init.headers ?? {}) },
});

export default function Dashboard() {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/challenges", authed());
    if (res.ok) setChallenges((await res.json()).challenges);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function checkIn(id: string, undo: boolean) {
    await fetch(`/api/challenges/${id}/checkin`, authed({ method: undo ? "DELETE" : "POST", body: undo ? undefined : "{}" }));
    load();
  }

  async function create(title: string, durationDays: number, category: string) {
    await fetch("/api/challenges", authed({ method: "POST", body: JSON.stringify({ title, durationDays, category }) }));
    load();
  }

  if (loading) return <p>Carregando...</p>;

  return (
    <>
      {challenges.map((c) => {
        const me = c.today.members.find((m) => m.id === userId);
        const partner = c.today.members.find((m) => m.id !== userId);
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
            <div style={{ display: "flex", gap: 8, fontSize: 13, marginBottom: 10 }}>
              <span>{me?.checkedIn ? "✅" : "⬜"} você</span>
              <span>{partner ? `${partner.checkedIn ? "✅" : "⬜"} ${partner.name}` : "aguardando par"}</span>
            </div>
            <button onClick={() => checkIn(c.id, !!me?.checkedIn)} style={btn(!!me?.checkedIn)}>
              {me?.checkedIn ? "Desfazer check-in" : "Bater o dia"}
            </button>
            {c.today.atRisk && !me?.checkedIn && (
              <p style={{ fontSize: 12, color: "#c2410c", marginBottom: 0 }}>
                A streak de {c.currentStreak} dias cai se vocês não baterem hoje.
              </p>
            )}
          </section>
        );
      })}

      <h2 style={{ fontSize: 16, marginTop: 28 }}>Começar um desafio</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {PRESETS.map((p) => (
          <button key={p.title} onClick={() => create(p.title, p.durationDays, p.category)} style={chip}>
            {p.title} · {p.durationDays}d
          </button>
        ))}
      </div>
    </>
  );
}

const card = (atRisk: boolean): React.CSSProperties => ({
  background: "#fff",
  border: `1px solid ${atRisk ? "#fdba74" : "#eee"}`,
  borderRadius: 14,
  padding: 16,
  marginBottom: 12,
});
const btn = (done: boolean): React.CSSProperties => ({
  width: "100%",
  padding: 12,
  borderRadius: 10,
  border: "none",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
  background: done ? "#eee" : "#e11d48",
  color: done ? "#555" : "#fff",
});
const chip: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: 999,
  border: "1px solid #ddd",
  background: "#fff",
  fontSize: 13,
  cursor: "pointer",
};
