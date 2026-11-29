import { headers } from "next/headers";
import { prisma } from "./prisma";

/**
 * STUB de autenticacao. Troque por NextAuth/Auth.js antes de qualquer deploy.
 * Hoje confia no header x-user-id — nao use em producao.
 */
export async function currentUser() {
  const id = (await headers()).get("x-user-id");
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, include: { couple: true } });
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Response("Nao autenticado", { status: 401 });
  return user;
}
