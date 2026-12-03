import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/server-env";

const API = "https://api.mercadopago.com";

export type MpPayment = {
  id: number;
  status: "pending" | "approved" | "authorized" | "in_process" | "in_mediation" | "rejected" | "cancelled" | "refunded" | "charged_back";
  status_detail?: string;
  external_reference?: string | null;
  transaction_amount: number;
  currency_id: string;
};

async function mp<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${serverEnv.mercadoPagoAccessToken()}`);
  headers.set("Content-Type", "application/json");
  if (init.idempotencyKey) headers.set("X-Idempotency-Key", init.idempotencyKey);
  const res = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Mercado Pago ${res.status} em ${path}: ${text.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export async function createPreference(input: {
  orderId: string;
  orderNumber: number;
  totalCents: number;
  payerEmail: string | null;
  siteUrl: string;
}): Promise<{ id: string; initPoint: string }> {
  const https = input.siteUrl.startsWith("https://");
  const back = `${input.siteUrl}/pedido/${input.orderId}`;
  const body = {
    // Um único item com o total já calculado no servidor (inclui desconto e frete),
    // para o valor cobrado ser exatamente orders.total_cents.
    items: [
      {
        id: input.orderId,
        title: `Pedido #${input.orderNumber} — Livros Infantis`,
        quantity: 1,
        unit_price: input.totalCents / 100,
        currency_id: "BRL",
      },
    ],
    payer: input.payerEmail ? { email: input.payerEmail } : undefined,
    external_reference: input.orderId,
    back_urls: { success: back, pending: back, failure: back },
    ...(https ? { auto_return: "approved", notification_url: `${input.siteUrl}/api/webhooks/mercadopago?source_news=webhooks` } : {}),
    statement_descriptor: "LIVROSINFANTIS",
    expires: true,
    expiration_date_to: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
  };
  const pref = await mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify(body),
    idempotencyKey: input.orderId,
  });
  return { id: pref.id, initPoint: pref.init_point };
}

export async function getPayment(id: string): Promise<MpPayment | null> {
  try {
    return await mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof Error && e.message.includes("Mercado Pago 404")) return null;
    throw e;
  }
}

/**
 * Valida o cabeçalho x-signature do webhook do Mercado Pago.
 * Manifesto: `id:{data.id};request-id:{x-request-id};ts:{ts};` (partes ausentes são omitidas),
 * HMAC-SHA256 com a assinatura secreta do webhook, comparado em tempo constante.
 */
export function verifyWebhookSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  if (!params.xSignature) return false;
  let ts: string | undefined;
  let v1: string | undefined;
  for (const part of params.xSignature.split(",")) {
    const [k, v] = part.split("=", 2).map((s) => s?.trim());
    if (k === "ts") ts = v;
    if (k === "v1") v1 = v;
  }
  if (!ts || !v1 || !/^[0-9a-f]{64}$/i.test(v1)) return false;

  // data.id alfanumérico deve ir em minúsculas no manifesto
  const dataId = params.dataId ? (/^[a-z0-9]+$/i.test(params.dataId) ? params.dataId.toLowerCase() : params.dataId) : null;
  let manifest = "";
  if (dataId) manifest += `id:${dataId};`;
  if (params.xRequestId) manifest += `request-id:${params.xRequestId};`;
  manifest += `ts:${ts};`;

  const expected = createHmac("sha256", serverEnv.mercadoPagoWebhookSecret()).update(manifest).digest();
  const received = Buffer.from(v1, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
