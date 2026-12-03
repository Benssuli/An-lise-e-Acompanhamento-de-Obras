import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { FORMAT_LABEL, formatBRL } from "@/lib/format";

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
}

export default async function AdminDashboard() {
  const { supabase } = await requireAdmin("/admin");
  const since = daysAgoIso(30);
  const [daily, products, review, toShip, lgpd] = await Promise.all([
    supabase.from("admin_sales_daily").select("*").gte("day", since).order("day", { ascending: false }),
    supabase.from("admin_product_sales").select("*").order("revenue_cents", { ascending: false }).limit(10),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("needs_review", true),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "paid").in("fulfillment_status", ["unfulfilled", "processing"]),
    supabase.from("lgpd_requests").select("id", { count: "exact", head: true }).in("status", ["pending", "processing"]),
  ]);
  const rows = daily.data ?? [];
  const total = rows.reduce((s, r) => s + (r.total_cents ?? 0), 0);
  const orders = rows.reduce((s, r) => s + (r.orders ?? 0), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Painel</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Receita (30 dias)" value={formatBRL(total)} />
        <Stat label="Pedidos pagos (30 dias)" value={String(orders)} />
        <Stat label="Ticket médio" value={orders ? formatBRL(Math.round(total / orders)) : "—"} />
        <Stat label="A enviar" value={String(toShip.count ?? 0)} href="/admin/pedidos?filtro=enviar" />
        <Stat label="Pedidos p/ revisar" value={String(review.count ?? 0)} href="/admin/pedidos?filtro=revisar" alert={(review.count ?? 0) > 0} />
      </div>
      {(lgpd.count ?? 0) > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Há {lgpd.count} solicitação(ões) LGPD em aberto. Prazo legal de resposta: 15 dias.
        </p>
      )}
      <section className="card">
        <h2 className="mb-3 font-semibold">Vendas por dia</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhuma venda nos últimos 30 dias.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr><th>Dia</th><th>Pedidos</th><th>Descontos</th><th>Frete</th><th className="text-right">Total</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.day} className="border-t">
                  <td>{r.day?.split("-").reverse().join("/")}</td>
                  <td>{r.orders}</td>
                  <td>{formatBRL(r.discount_cents)}</td>
                  <td>{formatBRL(r.shipping_cents)}</td>
                  <td className="text-right">{formatBRL(r.total_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">Mais vendidos</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-gray-500">
            <tr><th>Produto</th><th>Formato</th><th>Unidades</th><th className="text-right">Receita</th></tr>
          </thead>
          <tbody>
            {(products.data ?? []).map((p) => (
              <tr key={`${p.product_id}-${p.format}`} className="border-t">
                <td>{p.product_title}</td>
                <td>{p.format ? FORMAT_LABEL[p.format] : "—"}</td>
                <td>{p.units}</td>
                <td className="text-right">{formatBRL(p.revenue_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Stat({ label, value, href, alert }: { label: string; value: string; href?: string; alert?: boolean }) {
  const body = (
    <div className={`card ${alert ? "border-amber-400 bg-amber-50" : ""}`}>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
