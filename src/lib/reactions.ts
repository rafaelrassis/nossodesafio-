/** Reacoes permitidas no check-in do par. Fica fora do route handler:
 *  o Next recusa export que nao seja de rota em route.ts. */
export const EMOJIS = ["🔥", "❤️", "👏"] as const;
export type Emoji = (typeof EMOJIS)[number];

export function isEmoji(v: unknown): v is Emoji {
  return typeof v === "string" && (EMOJIS as readonly string[]).includes(v);
}
