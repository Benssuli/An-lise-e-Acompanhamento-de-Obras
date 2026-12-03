import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Defesa em profundidade: proxy.ts já barra sem login/aal2; aqui confere o papel; a RLS confere de novo.
  await requireAdmin("/admin");
  const links = [
    ["/admin", "Painel"],
    ["/admin/produtos", "Produtos"],
    ["/admin/pedidos", "Pedidos"],
    ["/admin/cupons", "Cupons"],
    ["/admin/categorias", "Categorias"],
  ] as const;
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2 border-b pb-3 text-sm">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-full border px-3 py-1 hover:bg-gray-50">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
