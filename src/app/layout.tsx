import type { Metadata, Viewport } from "next";
import Pwa from "./_components/Pwa";

export const metadata: Metadata = {
  title: "Nosso Desafio",
  description: "Metas do casal com streak compartilhada",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Nosso Desafio", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#e11d48",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "#faf7f5" }}>
        <main style={{ maxWidth: 520, margin: "0 auto", padding: 20 }}>{children}</main>
        <Pwa />
      </body>
    </html>
  );
}
