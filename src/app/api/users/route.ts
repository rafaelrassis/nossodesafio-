import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * POC: cria um usuario so com o nome. Sem senha, sem e-mail.
 * O vinculo real e o codigo de convite do casal.
 * TODO: Auth.js (magic link) antes de abrir pra publico.
 */
export async function POST(req: Request) {
  const { name } = (await req.json()) as { name?: string };
  if (!name?.trim()) return NextResponse.json({ error: "Nome obrigatorio" }, { status: 400 });

  const user = await prisma.user.create({
    data: { name: name.trim().slice(0, 40), email: `poc-${crypto.randomUUID()}@nossodesafio.local` },
  });
  return NextResponse.json({ user: { id: user.id, name: user.name } }, { status: 201 });
}

/** GET ?id= : recupera o usuario salvo no localStorage */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ user: null });

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, coupleId: true },
  });
  return NextResponse.json({ user });
}
