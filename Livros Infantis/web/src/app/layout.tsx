import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import { connection } from "next/server";
import { CartBadge } from "@/components/cart-badge";
import { SwRegister } from "@/components/sw-register";
import { getClaims } from "@/lib/auth";
import { COMPANY } from "@/lib/company";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

// Fontes da marca servidas pelo próprio site (CSP font-src 'self'). Licença SIL OFL em src/fonts.
const fredoka = localFont({
  src: [
    { path: "../fonts/fredoka-latin-600-normal.woff2", weight: "600" },
    { path: "../fonts/fredoka-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-fredoka",
  display: "swap",
});
const nunito = localFont({
  src: [
    { path: "../fonts/nunito-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/nunito-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-nunito",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Doodlinho — livros de colorir", template: "%s · Doodlinho" },
  description: "Livrinhos de colorir para imprimir em casa (PDF) ou receber impressos. Por idade, tema e dificuldade.",
  applicationName: "Doodlinho",
  appleWebApp: { capable: true, title: "Doodlinho", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#ff6b6b",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Nonce de CSP por requisição exige renderização dinâmica em todas as páginas
  await connection();
  const claims = await getClaims();

  return (
    <html lang="pt-BR" className={`${fredoka.variable} ${nunito.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" aria-label="Doodlinho — página inicial" className="flex items-center gap-2">
              <svg viewBox="0 0 200 200" width="36" height="36" aria-hidden="true">
                <path d="M100 18 C100 18 158 86 158 124 A58 58 0 0 1 42 124 C42 86 100 18 100 18 Z" fill="#FF6B6B" stroke="#2B2D42" strokeWidth="9" strokeLinejoin="round" />
                <circle cx="82" cy="128" r="8" fill="#2B2D42" />
                <circle cx="118" cy="128" r="8" fill="#2B2D42" />
                <path d="M88 150 Q100 162 112 150" fill="none" stroke="#2B2D42" strokeWidth="8" strokeLinecap="round" />
              </svg>
              <span className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-foreground">
                D<span className="text-brand-soft">o</span><span className="text-mint">o</span>dl<span className="text-accent">i</span>nh<span className="text-[#9b5de5]">o</span>
              </span>
            </Link>
            <div className="ml-auto flex items-center gap-4 text-sm font-medium">
              <Link href="/" className="hover:text-brand">Livros</Link>
              <Link href="/colorir" className="hidden hover:text-brand sm:inline">Colorir</Link>
              {claims ? (
                <>
                  <Link href="/minha-biblioteca" className="hover:text-brand">Minha biblioteca</Link>
                  <Link href="/conta" className="hover:text-brand">Conta</Link>
                </>
              ) : (
                <Link href="/entrar" className="hover:text-brand">Entrar</Link>
              )}
              <CartBadge />
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-gray-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-4 px-4 py-6 text-sm text-gray-600">
            <span>© {new Date().getFullYear()} Doodlinho</span>
            <Link href="/termos" className="hover:underline">Termos de Uso</Link>
            <Link href="/privacidade" className="hover:underline">Política de Privacidade e Cookies</Link>
            <Link href="/colorir" className="hover:underline">Modo Colorir</Link>
            <p className="w-full text-xs text-gray-500">
              {COMPANY.name} · CNPJ {COMPANY.cnpj} · {COMPANY.address} · Atendimento: {COMPANY.email}
            </p>
          </div>
        </footer>
        <SwRegister />
      </body>
    </html>
  );
}
