import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { sessionUserId } from "./session";

/**
 * Sessao em cookie httpOnly assinado (HMAC). O cliente nao escolhe quem e:
 * nao existe mais header x-user-id. Proximo passo: Auth.js com magic link,
 * que reaproveita este mesmo cookie como sessao.
 */
export async function currentUser() {
  const id = await sessionUserId();
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, include: { couple: true } });
}

export const unauthorized = () =>
  NextResponse.json({ error: "Nao autenticado" }, { status: 401 });
