import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSession } from "@/lib/session";

/**
 * Cria o usuario so com o nome e abre a sessao em cookie httpOnly.
 * Sem senha e sem e-mail: o vinculo real e o codigo de convite do casal.
 * TODO: Auth.js (magic link) pra recuperar conta em outro device.
 */
export async function POST(req: Request) {
  const { name } = (await req.json()) as { name?: string };
  if (!name?.trim()) return NextResponse.json({ error: "Nome obrigatorio" }, { status: 400 });

  const user = await prisma.user.create({
    data: { name: name.trim().slice(0, 40), email: `poc-${crypto.randomUUID()}@nossodesafio.local` },
  });

  try {
    await setSession(user.id);
  } catch {
    return NextResponse.json(
      { error: "Servidor sem SESSION_SECRET configurado" },
      { status: 503 }
    );
  }
  return NextResponse.json({ user: { id: user.id, name: user.name, coupleId: null } }, { status: 201 });
}
