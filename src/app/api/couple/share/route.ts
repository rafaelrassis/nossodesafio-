import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentUser, unauthorized } from "@/lib/auth";

const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

function slug(length = 10): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/**
 * POST: liga o cartao publico. Opt-in explicito, slug aleatorio.
 * O cartao mostra so numeros agregados — sem nomes, notas ou titulos.
 */
export async function POST() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ error: "Sem casal" }, { status: 400 });
  if (user.couple?.shareSlug) return NextResponse.json({ shareSlug: user.couple.shareSlug });

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const couple = await prisma.couple.update({
        where: { id: user.coupleId },
        data: { shareSlug: slug() },
        select: { shareSlug: true },
      });
      return NextResponse.json({ shareSlug: couple.shareSlug }, { status: 201 });
    } catch {
      continue; // colisao: tenta de novo
    }
  }
  return NextResponse.json({ error: "Falha ao gerar link" }, { status: 500 });
}

/** DELETE: desliga o cartao publico. */
export async function DELETE() {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (!user.coupleId) return NextResponse.json({ error: "Sem casal" }, { status: 400 });

  await prisma.couple.update({ where: { id: user.coupleId }, data: { shareSlug: null } });
  return NextResponse.json({ ok: true });
}
