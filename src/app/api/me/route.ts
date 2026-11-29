import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { clearSession } from "@/lib/session";

/** Quem sou eu, pelo cookie. Nao aceita id por querystring — isso vazava dados. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({
    user: { id: user.id, name: user.name, coupleId: user.coupleId },
  });
}

/** Sair deste device. */
export async function DELETE() {
  await clearSession();
  return NextResponse.json({ ok: true });
}
