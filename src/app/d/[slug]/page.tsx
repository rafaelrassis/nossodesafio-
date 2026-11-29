import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { coupleProgress } from "@/lib/streak";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const couple = await prisma.couple.findUnique({ where: { shareSlug: slug }, select: { id: true } });
  if (!couple) return { title: "Nosso Desafio" };

  const p = await coupleProgress(couple.id);
  return {
    title: `${p.level.label} · ${p.totalDays} dias juntos — Nosso Desafio`,
    description: `Melhor streak: ${p.bestStreakEver} dias. ${p.challengesDone} desafios concluídos.`,
  };
}

/** Cartao publico, opt-in. Só agregados: nenhum nome, nota ou título de desafio. */
export default async function SharedCard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const couple = await prisma.couple.findUnique({
    where: { shareSlug: slug },
    select: { id: true, startedAt: true },
  });
  if (!couple) notFound();

  const p = await coupleProgress(couple.id);
  const desde = couple.startedAt.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div style={{ textAlign: "center", padding: "24px 0" }}>
      <div
        style={{
          background: "linear-gradient(160deg,#e11d48,#be123c)",
          color: "#fff", borderRadius: 20, padding: "32px 20px",
        }}
      >
        <p style={{ margin: 0, fontSize: 13, opacity: 0.85, letterSpacing: 2 }}>
          {p.level.label.toUpperCase()}
        </p>
        <p style={{ margin: "10px 0 0", fontSize: 64, fontWeight: 800, lineHeight: 1 }}>
          {p.totalDays}
        </p>
        <p style={{ margin: "4px 0 20px", fontSize: 15, opacity: 0.9 }}>dias juntos</p>

        <div style={{ display: "flex", justifyContent: "center", gap: 24, fontSize: 13 }}>
          <span>🔥 recorde {p.bestStreakEver}</span>
          <span>🏆 {p.challengesDone} desafios</span>
          <span>❤️ {p.reactions}</span>
        </div>
      </div>

      <p style={{ fontSize: 12, color: "#999", marginTop: 14 }}>dupla desde {desde}</p>
      <a href="/" style={{ fontSize: 14, color: "#e11d48", fontWeight: 600 }}>
        Criar o desafio de vocês →
      </a>
    </div>
  );
}
