import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { FULFILLMENT_LABEL, ORDER_STATUS_LABEL, formatBRL, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Pedido", robots: { index: false } };

export default async function Page({ params }: PageProps<"/pedido/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireUser(`/pedido/${id}`);
  // RLS: só retorna se o pedido for do usuário logado
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_number, status, fulfillment_status, subtotal_cents, discount_cents, shipping_cents, total_cents, tracking_code, created_at, paid_at, order_items(id, product_title, format, quantity, total_cents)")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Pedido #{order.order_number}</h1>
      <div className="card space-y-2">
        <p>Status: <strong>{ORDER_STATUS_LABEL[order.status]}</strong></p>
        {order.status === "pending" && (
          <p className="text-sm text-gray-600">
            Assim que o Mercado Pago confirmar o pagamento (Pix costuma levar segundos), seus PDFs aparecem na biblioteca. Atualize esta página em instantes.
          </p>
        )}
        {order.status === "paid" && (
          <p className="text-sm text-green-700">Pagamento confirmado em {formatDate(order.paid_at)}.</p>
        )}
        {order.fulfillment_status && <p>Entrega: <strong>{FULFILLMENT_LABEL[order.fulfillment_status]}</strong>{order.tracking_code ? ` · rastreio ${order.tracking_code}` : ""}</p>}
      </div>
      <ul className="card divide-y text-sm">
        {order.order_items.map((i) => (
          <li key={i.id} className="flex justify-between py-2">
            <span>{i.product_title} · {i.format === "digital" ? "PDF" : `Impresso × ${i.quantity}`}</span>
            <span>{formatBRL(i.total_cents)}</span>
          </li>
        ))}
        <li className="flex justify-between py-2"><span>Desconto</span><span>− {formatBRL(order.discount_cents)}</span></li>
        <li className="flex justify-between py-2"><span>Frete</span><span>{formatBRL(order.shipping_cents)}</span></li>
        <li className="flex justify-between py-2 font-bold"><span>Total</span><span>{formatBRL(order.total_cents)}</span></li>
      </ul>
      <Link href="/minha-biblioteca" className="btn-primary">Ir para minha biblioteca</Link>
    </div>
  );
}
