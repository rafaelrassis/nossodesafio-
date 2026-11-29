import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { coupleProgress } from "@/lib/streak";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Nosso Desafio";

/** Imagem do story: numeros agregados, nenhum dado pessoal. */
export default async function Image(
  { params }: { params: { slug: string } | Promise<{ slug: string }> }
) {
  const { slug } = await params; // Next 15 entrega sync aqui; await cobre os dois casos
  const couple = await prisma.couple.findUnique({
    where: { shareSlug: slug },
    select: { id: true },
  });
  const p = couple ? await coupleProgress(couple.id) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", background: "#e11d48",
          color: "#fff", fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 8, opacity: 0.85 }}>
          {(p?.level.label ?? "NOSSO DESAFIO").toUpperCase()}
        </div>
        <div style={{ fontSize: 200, fontWeight: 800, lineHeight: 1, marginTop: 12 }}>
          {p?.totalDays ?? 0}
        </div>
        <div style={{ fontSize: 40, opacity: 0.9 }}>dias juntos</div>
        <div style={{ fontSize: 30, opacity: 0.8, marginTop: 32 }}>
          recorde {p?.bestStreakEver ?? 0} dias · {p?.challengesDone ?? 0} desafios
        </div>
      </div>
    ),
    size
  );
}
