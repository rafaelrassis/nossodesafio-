"use client";

import { useEffect, useState } from "react";

type Progress = {
  totalDays: number; bestStreakEver: number; challengesDone: number;
  reactions: number; score: number;
  level: { label: string; nextLabel: string | null; nextAt: number | null };
};
type Row = {
  id: string; title: string; status: "COMPLETED" | "FAILED";
  durationDays: number; completedDays: number; bestStreak: number; startDay: string;
  summary: { checkIns: number; reactions: number };
};

export default function Historico() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/history")
      .then((r) => r.json())
      .then((d) => { setProgress(d.progress); setRows(d.challenges ?? []); })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Carregando...</p>;
  if (!progress) return <p style={{ fontSize: 14 }}>Entre numa dupla pra ter recordes.</p>;

  return (
    <>
      <section style={box}>
        <p style={{ margin: 0, fontSize: 13, color: "#9a3412", letterSpacing: 2 }}>
          {progress.level.label.toUpperCase()}
        </p>
        <p style={{ fontSize: 40, fontWeight: 800, margin: "6px 0 0" }}>{progress.score}</p>
        <p style={{ fontSize: 13, color: "#666", margin: "2px 0 12px" }}>pontos do casal</p>
        <div style={{ display: "flex", gap: 18, fontSize: 13, flexWrap: "wrap" }}>
          <span>{progress.totalDays} dias juntos</span>
          <span>🔥 recorde {progress.bestStreakEver}</span>
          <span>🏆 {progress.challengesDone} concluídos</span>
          <span>❤️ {progress.reactions}</span>
        </div>
        <p style={{ fontSize: 11, color: "#999", marginTop: 10, marginBottom: 0 }}>
          dias × 10 + recorde × 5 + reações
        </p>
      </section>

      {rows.length === 0 && <p style={{ fontSize: 14, color: "#666" }}>Nenhum desafio fechado ainda.</p>}

      {rows.map((r) => (
        <section key={r.id} style={{ ...box, background: "#fff" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <strong style={{ fontSize: 15 }}>{r.status === "COMPLETED" ? "🏆" : "⏹"} {r.title}</strong>
            <span style={{ fontSize: 12, color: "#999" }}>desde {r.startDay}</span>
          </div>
          <p style={{ fontSize: 13, color: "#666", margin: "6px 0 0" }}>
            {r.completedDays}/{r.durationDays} dias · recorde {r.bestStreak} ·{" "}
            {r.summary.checkIns} check-ins · {r.summary.reactions} reações
          </p>
        </section>
      ))}
    </>
  );
}

const box: React.CSSProperties = {
  background: "#fff7ed", border: "1px solid #eee",
  borderRadius: 14, padding: 16, marginBottom: 12,
};
