export const metadata = { title: "Nosso Desafio", description: "Metas do casal com streak compartilhada" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "#faf7f5" }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: 20 }}>{children}</main>
      </body>
    </html>
  );
}
