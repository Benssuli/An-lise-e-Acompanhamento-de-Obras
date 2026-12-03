import { NextResponse, type NextRequest } from "next/server";
import { getPayment, verifyWebhookSignature } from "@/lib/mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";
import { stampOrderPdfs } from "@/lib/watermark";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 64 * 1024) return NextResponse.json({ error: "payload too large" }, { status: 413 });
  let body: { id?: string | number; type?: string; topic?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const dataId = request.nextUrl.searchParams.get("data.id") ?? (body.data?.id != null ? String(body.data.id) : null);
  const type = request.nextUrl.searchParams.get("type") ?? body.type ?? body.topic ?? "";
  const xRequestId = request.headers.get("x-request-id");

  // 1) Assinatura ANTES de qualquer processamento
  if (!verifyWebhookSignature({ xSignature: request.headers.get("x-signature"), xRequestId, dataId })) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }
  if (type !== "payment" || !dataId || !/^\d{1,30}$/.test(dataId)) {
    return NextResponse.json({ ignored: true });
  }

  const admin = createAdminClient();
  const eventId = body.id != null ? String(body.id) : `${xRequestId ?? "sem-request-id"}:${dataId}`;

  // 2) Idempotência por evento
  const { data: inserted, error: insErr } = await admin
    .from("webhook_events")
    .insert({ provider: "mercadopago", event_id: eventId, event_type: `${type}:${body.action ?? ""}`, payload: body })
    .select("id")
    .maybeSingle();
  let eventRowId = inserted?.id;
  if (insErr) {
    if (insErr.code !== "23505") return NextResponse.json({ error: "db" }, { status: 500 });
    const { data: prev } = await admin
      .from("webhook_events")
      .select("id, processed_at")
      .eq("provider", "mercadopago")
      .eq("event_id", eventId)
      .single();
    if (prev?.processed_at) return NextResponse.json({ duplicate: true });
    eventRowId = prev?.id;
  }

  try {
    // 3) Nunca confia no corpo da notificação: consulta o pagamento na API
    const payment = await getPayment(dataId);
    let outcome = "payment_not_found";
    if (payment) {
      const orderId = payment.external_reference ?? "";
      if (!UUID.test(orderId)) {
        outcome = "sem_external_reference";
      } else if (payment.status === "approved") {
        const { data, error } = await admin.rpc("fulfill_paid_order", {
          p_order_id: orderId,
          p_provider: "mercadopago",
          p_provider_payment_id: String(payment.id),
          p_amount_cents: Math.round(payment.transaction_amount * 100),
          p_currency: payment.currency_id,
        });
        if (error) throw new Error(`fulfill_paid_order: ${error.message}`);
        outcome = String(data);
        if (data === "fulfilled") await stampOrderPdfs(admin, orderId);
      } else if (payment.status === "refunded" || payment.status === "charged_back") {
        const { data, error } = await admin.rpc("revoke_order_access", {
          p_order_id: orderId,
          p_status: payment.status === "refunded" ? "refunded" : "chargeback",
          p_reason: `mercadopago:${payment.id}`,
        });
        if (error) throw new Error(`revoke_order_access: ${error.message}`);
        outcome = `revoked:${data}`;
      } else if (payment.status === "rejected" || payment.status === "cancelled") {
        await admin.from("orders").update({ status: "failed" }).eq("id", orderId).eq("status", "pending");
        outcome = payment.status;
      } else {
        outcome = `ignorado:${payment.status}`;
      }
    }
    if (eventRowId) {
      await admin
        .from("webhook_events")
        .update({ processed_at: new Date().toISOString(), processing_error: null, event_type: `${type}:${body.action ?? ""}:${outcome}`.slice(0, 120) })
        .eq("id", eventRowId);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (eventRowId) await admin.from("webhook_events").update({ processing_error: message.slice(0, 1000) }).eq("id", eventRowId);
    // 500 → o Mercado Pago reenvia a notificação depois
    return NextResponse.json({ error: "processing_failed" }, { status: 500 });
  }
}
