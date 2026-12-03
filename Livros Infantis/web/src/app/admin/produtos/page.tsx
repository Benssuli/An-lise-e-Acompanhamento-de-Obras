import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { FORMAT_LABEL, formatBRL } from "@/lib/format";

export default async function AdminProducts() {
  const { supabase } = await requireAdmin("/admin/produtos");
  const { data } = await supabase
    .from("products")
    .select("id, title, slug, kind, is_active, updated_at, product_variants(format, price_cents, stock_quantity, is_active), product_files(version)")
    .order("updated_at", { ascending: false });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Produtos</h1>
        <Link href="/admin/produtos/novo" className="btn-primary">Novo produto</Link>
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-gray-500">
          <tr><th>Título</th><th>Tipo</th><th>Variantes</th><th>PDF</th><th>Status</th></tr>
        </thead>
        <tbody>
          {(data ?? []).map((p) => (
            <tr key={p.id} className="border-t align-top">
              <td className="py-2"><Link className="font-medium text-brand hover:underline" href={`/admin/produtos/${p.id}`}>{p.title}</Link><br /><span className="text-xs text-gray-500">/{p.slug}</span></td>
              <td>{p.kind === "bundle" ? "Combo" : "Livro"}</td>
              <td>
                {p.product_variants.map((v) => (
                  <div key={v.format} className={v.is_active ? "" : "text-gray-400 line-through"}>
                    {FORMAT_LABEL[v.format]}: {formatBRL(v.price_cents)}
                    {v.format === "physical" && ` · estoque ${v.stock_quantity}`}
                  </div>
                ))}
              </td>
              <td>{p.product_files ? `v${p.product_files.version}` : "—"}</td>
              <td>{p.is_active ? <span className="text-green-700">Publicado</span> : <span className="text-gray-500">Rascunho</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
