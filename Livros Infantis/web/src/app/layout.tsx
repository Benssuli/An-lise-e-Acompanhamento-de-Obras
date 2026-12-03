import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CartBadge } from "@/components/cart-badge";
import { SwRegister } from "@/components/sw-register";
import { getClaims } from "@/lib/auth";
import { COMPANY } from "@/lib/company";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Livros Infantis — livrinhos de colorir", template: "%s · Livros Infantis" },
  description: "Livrinhos de colorir para imprimir em casa (PDF) ou receber impressos. Por idade, tema e dificuldade.",
  applicationName: "Livros Infantis",
  appleWebApp: { capable: true, title: "Livros Infantis", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#e85d75",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Nonce de CSP por requisição exige renderização dinâmica em todas as páginas
  await connection();
  const claims = await getClaims();

  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" className="text-lg font-extrabold text-brand">
              🖍️ Livros Infantis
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
            <span>© {new Date().getFullYear()} Livros Infantis</span>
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
