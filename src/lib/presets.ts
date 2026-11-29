export type Preset = {
  title: string;
  category: "FITNESS" | "FINANCE" | "CONNECTION" | "HEALTH" | "LEARNING" | "CUSTOM";
  durationDays: number;
};

/** Catalogo gratis — o que reduz a friccao do onboarding. */
export const PRESETS: Preset[] = [
  { title: "Academia 4x por semana", category: "FITNESS", durationDays: 30 },
  { title: "Sem celular no jantar", category: "CONNECTION", durationDays: 30 },
  { title: "10 mil passos por dia", category: "HEALTH", durationDays: 21 },
  { title: "Zero delivery", category: "FINANCE", durationDays: 30 },
  { title: "10 paginas de leitura", category: "LEARNING", durationDays: 30 },
  { title: "Um elogio por dia", category: "CONNECTION", durationDays: 14 },
  { title: "2L de agua", category: "HEALTH", durationDays: 30 },
  { title: "Dormir antes da meia-noite", category: "HEALTH", durationDays: 21 },
];

/** Pacotes pagos. O gating e no servidor — o cliente nao decide o plano. */
export const PREMIUM_PACKS: { name: string; presets: Preset[] }[] = [
  {
    name: "Reset de 7 dias",
    presets: [
      { title: "7 dias sem álcool", category: "HEALTH", durationDays: 7 },
      { title: "7 dias sem rede social à noite", category: "CONNECTION", durationDays: 7 },
    ],
  },
  {
    name: "Finanças do casal",
    presets: [
      { title: "Registrar todo gasto", category: "FINANCE", durationDays: 60 },
      { title: "Nenhuma compra por impulso", category: "FINANCE", durationDays: 60 },
    ],
  },
  {
    name: "Conexão 21 dias",
    presets: [
      { title: "Uma pergunta nova por dia", category: "CONNECTION", durationDays: 21 },
      { title: "15 min de conversa sem tela", category: "CONNECTION", durationDays: 21 },
    ],
  },
];

const PREMIUM_TITLES = new Set(PREMIUM_PACKS.flatMap((p) => p.presets.map((x) => x.title)));

/** Titulo pertence a um pacote pago? */
export function isPremiumTitle(title: string): boolean {
  return PREMIUM_TITLES.has(title.trim());
}
