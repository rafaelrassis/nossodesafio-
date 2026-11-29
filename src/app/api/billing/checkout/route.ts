import { NextResponse } from "next/server";
import { currentUser, unauthorized } from "@/lib/auth";

/**
 * STUB de checkout. Nao existe cobranca: sem Stripe configurado isto
 * responde 501 de proposito, pra ninguem achar que pagou.
 * Proximo passo: Stripe Checkout + webhook setando Couple.plan = PREMIUM.
 */
export async function POST() {
  const user = await currentUser();
  if (!user) return unauthorized();

  return NextResponse.json(
    {
      error: "Pagamento ainda nao disponivel",
      detail: "Stripe nao configurado neste ambiente. Nenhuma cobranca foi feita.",
    },
    { status: 501 }
  );
}
