"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminState } from "@/components/admin/status";
import { requireAdmin } from "@/lib/auth";

const schema = z.object({
  fulfillment_status: z.enum(["unfulfilled", "processing", "shipped", "delivered", "returned"]),
  shipping_service: z.string().trim().max(60),
  tracking_code: z.string().trim().max(64).regex(/^[A-Za-z0-9-]*$/, "Código de rastreio inválido"),
  needs_review: z.boolean(),
});

export async function updateOrder(orderId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin("/admin/pedidos");
  const parsed = schema.safeParse({
    fulfillment_status: fd.get("fulfillment_status"),
    shipping_service: fd.get("shipping_service") ?? "",
    tracking_code: fd.get("tracking_code") ?? "",
    needs_review: fd.get("needs_review") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { data: order } = await supabase.from("orders").select("status, fulfillment_status, shipped_at, delivered_at").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, message: "Pedido não encontrado" };
  if (order.fulfillment_status === null) return { ok: false, message: "Pedido só digital: não há entrega." };
  const v = parsed.data;
  if (order.status !== "paid" && ["shipped", "delivered"].includes(v.fulfillment_status))
    return { ok: false, message: "Só envie pedidos pagos." };
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("orders")
    .update({
      fulfillment_status: v.fulfillment_status,
      shipping_service: v.shipping_service || null,
      tracking_code: v.tracking_code || null,
      needs_review: v.needs_review,
      shipped_at: ["shipped", "delivered"].includes(v.fulfillment_status) ? (order.shipped_at ?? now) : order.shipped_at,
      delivered_at: v.fulfillment_status === "delivered" ? (order.delivered_at ?? now) : order.delivered_at,
    })
    .eq("id", orderId);
  if (error) return { ok: false, message: "Não foi possível salvar." };
  revalidatePath("/admin/pedidos");
  return { ok: true, message: "Pedido atualizado." };
}
