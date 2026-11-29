# Nosso Desafio

Metas de casal com **streak compartilhada**: o dia só conta se os dois baterem o check-in.

## Rodar

```bash
npm install
cp .env.example .env   # aponte pro seu Postgres
npm run db:push
npm run seed           # imprime o codigo de convite e os userIds
npm run dev
```

O auth é um stub (`src/lib/auth.ts`, header `x-user-id`). No browser:
`localStorage.setItem("userId", "<id do seed>")` e recarregue.

## Como a streak funciona

`src/lib/streak.ts` → `resolveChallenge()`:
- apura só dias **fechados** (até ontem), nunca o dia corrente;
- **não existe streak solo**: dupla com menos de 2 membros nunca completa dia;
- dia completo = check-in de todos os membros;
- dia incompleto gasta um `freeze` se houver, senão zera a streak;
- ganha 1 `freeze` a cada 15 dias de streak (teto de 2);
- roda em transação: dois GETs simultâneos não apuram o mesmo dia duas vezes;
- idempotente via `lastResolvedDay`;
- dias são `string` YYYY-MM-DD no fuso do casal — sem bug de virada de dia.

## Próximos passos

1. Auth de verdade (Auth.js + magic link).
2. Cron diário (Vercel Cron → `resolveChallenge`) + push "seu par já bateu, falta você".
3. Monetização: pacotes de desafio premium.
