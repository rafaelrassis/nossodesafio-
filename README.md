# Nosso Desafio

Metas de casal com **streak compartilhada**: o dia só conta se os dois baterem o check-in.

## Rodar

```bash
npm install
cp .env.example .env            # Postgres + segredos (veja abaixo)
openssl rand -base64 48         # -> SESSION_SECRET
npx web-push generate-vapid-keys # -> VAPID_*  (public vai em NEXT_PUBLIC_ tambem)
openssl rand -hex 32            # -> CRON_SECRET
npm run db:push
npm run dev
```

## Sessão

Cookie `nd_session` httpOnly, assinado com HMAC-SHA256 (`src/lib/session.ts`).
Não existe mais header `x-user-id` nem `userId` no localStorage — o cliente
não escolhe quem é. Sem `SESSION_SECRET` o app não cria usuário (503).
Próximo passo: Auth.js (magic link) reaproveitando este mesmo cookie,
pra recuperar conta em outro device.

## Avisos (Web Push)

`src/lib/push.ts` + `public/sw.js`. Dispara quando:
- um bate e o outro ainda não (no próprio POST do check-in);
- o par entra na dupla;
- o par reage ao seu check-in;
- cron da noite (`/api/cron/remind`, 21:00 BRT) — só pra quem está devendo;
- a streak cai (`/api/cron/resolve`).

A notificação que carrega `challengeId` mostra o botão **"Bater agora"**:
o service worker faz o check-in com o cookie de sessão do próprio device
(nenhum token viaja no payload) e responde com uma notificação de
confirmação. iOS ignora `actions` — degrada pro clique normal.

Sem as chaves VAPID nada é enviado (no-op silencioso), o resto funciona.

## Cron (Vercel)

`vercel.json` — horários em UTC:
- `00:00 UTC` (21:00 BRT) → `/api/cron/remind`
- `03:20 UTC` (00:20 BRT) → `/api/cron/resolve`

Protegidos por `Authorization: Bearer $CRON_SECRET`. Sem o secret, 401.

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

## Freeze (manual)

O freeze **não é mais automático**. Um dia incompleto só é poupado se o casal
pediu — `POST /api/challenges/[id]/freeze` grava o dia na tabela `Freeze` e
`resolveChallenge` só perdoa dias pedidos. Esqueceu de pedir, a streak zera.
É de propósito: gastar o freeze passa a ser decisão conjunta e visível.

## Lembrete por desafio

`Challenge.reminderHour` (0-23, null = 21h). O cron `/api/cron/remind` só
respeita esse horário com `CRON_HOURLY=1` **e** cron de hora em hora
(`0 * * * *`), o que exige Vercel Pro. No Hobby (cron 1x/dia) o horário é
ignorado e avisa todo mundo que está devendo — o comportamento anterior.

## Cartão público

Opt-in por casal: `POST /api/couple/share` gera um `shareSlug` aleatório e
`/d/[slug]` publica **só agregados** — nível, dias juntos, recorde, nº de
desafios e reações. Nenhum nome, nota ou título de desafio. `DELETE` desliga.
`opengraph-image.tsx` gera o PNG do story com os mesmos números.

## Pacotes pagos

`PREMIUM_PACKS` em `src/lib/presets.ts`, gating **no servidor**
(`POST /api/challenges` → 402 se o título é premium e `Couple.plan !== PREMIUM`).
`POST /api/billing/checkout` é stub e responde **501** de propósito: não existe
cobrança neste ambiente. Falta Stripe Checkout + webhook setando `plan`.

## Progressão

O que sobrevive ao fim de um desafio (`coupleProgress` em `src/lib/streak.ts`):

- nível do casal por dias completos acumulados — Bronze 0, Prata 30, Ouro 100, Diamante 365;
- pontuação: `dias × 10 + recorde × 5 + reações` (derivada, em `/historico`);
- o nível define o `freezesLeft` inicial do próximo desafio (1 / 2 / 2 / 3), teto 3;
- desafio `COMPLETED` vira tela de fechamento com "Repetir" ou "Arquivar";
- `archivedAt` tira da tela sem apagar histórico — os dias continuam contando no nível.

## Próximos passos

1. Auth.js (magic link) pra recuperar conta em outro device.
2. Stripe Checkout + webhook pra tirar o paywall do stub.
3. Rota `/repeat` atômica (hoje são duas chamadas sem transação).
4. Cron agregado quando passar de ~500 desafios ativos.
