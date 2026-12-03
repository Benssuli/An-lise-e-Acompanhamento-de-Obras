import { requireAdmin } from "@/lib/auth";
import { FORMAT_LABEL, ORDER_STATUS_LABEL, formatBRL, formatDate } from "@/lib/format";
import { updateOrder } from "./actions";
import { OrderForm } from "./order-form";

type Address = { recipient?: string; street?: string; number?: string; complement?: string; district?: string; city?: string; state?: string; zip?: string };

export default async function AdminOrders({ searchParams }: PageProps<"/admin/pedidos">) {
  const { filtro } = await searchParams;
  const { supabase } = await requireAdmin("/admin/pedidos");
  let q = supabase
    .from("orders")
    .select("id, order_number, status, fulfillment_status, total_cents, customer_name, customer_email, shipping_address, shipping_service, tracking_code, needs_review, created_at, paid_at, order_items(product_title, format, quantity)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (filtro === "revisar") q = q.eq("needs_review", true);
  if (filtro === "enviar") q = q.eq("status", "paid").in("fulfillment_status", ["unfulfilled", "processing"]);
  const { data } = await q;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pedidos</h1>
      <div className="flex gap-2 text-sm">
        <a href="/admin/pedidos" className="underline">Todos</a>
        <a href="/admin/pedidos?filtro=enviar" className="underline">A enviar</a>
        <a href="/admin/pedidos?filtro=revisar" className="underline">Para revisar</a>
      </div>
      <p className="text-xs text-gray-500">Dados pessoais exibidos só para operar o pedido (LGPD: finalidade e minimização). Não exporte nem copie para fora do painel.</p>
      <div className="space-y-3">
        {(data ?? []).map((o) => {
          const addr = (o.shipping_address ?? null) as Address | null;
          return (
            <div key={o.id} className={`card space-y-2 ${o.needs_review ? "border-amber-400" : ""}`}>
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-semibold">#{o.order_number} · {ORDER_STATUS_LABEL[o.status]} · {formatBRL(o.total_cents)}</p>
                <p className="text-xs text-gray-500">{formatDate(o.created_at)}</p>
              </div>
              <p className="text-sm">{o.customer_name ?? "—"} · {o.customer_email ?? "—"}</p>
              <ul className="text-sm text-gray-700">
                {o.order_items.map((i, n) => <li key={n}>{i.quantity}× {i.product_title} ({FORMAT_LABEL[i.format]})</li>)}
              </ul>
              {addr && (
                <p className="text-sm text-gray-700">
                  {addr.recipient} — {addr.street}, {addr.number}{addr.complement ? ` — ${addr.complement}` : ""} · {addr.district} · {addr.city}/{addr.state} · CEP {addr.zip}
                </p>
              )}
              <OrderForm action={updateOrder.bind(null, o.id)} initial={o} />
            </div>
          );
        })}
        {!data?.length && <p className="text-sm text-gray-500">Nenhum pedido.</p>}
      </div>
    </div>
  );
}
