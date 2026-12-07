import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { SITE_URL } from "@/lib/env";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createPreference } from "@/lib/mercadopago";
import { serverEnv } from "@/lib/server-env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UF = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;

const addressSchema = z.object({
  recipient: z.string().trim().min(3).max(120),
  zip: z.string().trim().regex(/^\d{5}-?\d{3}$/, "CEP inválido"),
  street: z.string().trim().min(2).max(160),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(80).optional().default(""),
  district: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  state: z.enum(UF),
});

// Pedidos criados por usuário em 1 hora (anti-abuso/teste de cartões)
const MAX_ORDERS_PER_HOUR = 10;

const bodySchema = z.object({
  // Gerado no navegador por tentativa de checkout: clique duplo não cria dois pedidos
  idempotencyKey: z.uuid(),
  items: z
    .array(z.object({ variantId: z.uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(50),
  couponCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,32}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  shippingAddress: addressSchema.optional(),
  // true = só calcula e devolve o resumo (transparência de preço antes de pagar)
  dryRun: z.boolean().optional().default(false),
});

const MIN_TOTAL_CENTS = 100;

function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: NextRequest) {
  // CSRF: só aceita chamadas do próprio site
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(SITE_URL).origin && origin !== request.nextUrl.origin) return fail("Origem não permitida", 403);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) return fail("Faça login para finalizar a compra.", 401);
  const userId = claims.sub as string;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, lgpd_consent_at, terms_version, privacy_version")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.lgpd_consent_at || profile.terms_version !== TERMS_VERSION || profile.privacy_version !== PRIVACY_VERSION) {
    return fail("Aceite os Termos e a Política de Privacidade para continuar.", 403);
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Carrinho inválido.");
  const input = parsed.data;

  const admin = createAdminClient();

  // Reenvio da mesma tentativa: devolve o checkout já criado
  const { data: existing } = await admin
    .from("orders")
    .select("id, user_id, status, provider_checkout_id")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (existing) {
    if (existing.user_id !== userId) return fail("Tentativa de checkout inválida.", 409);
    return fail("Este pedido já foi criado. Atualize o carrinho e tente de novo.", 409);
  }

  // Consolida itens repetidos
  const qty = new Map<string, number>();
  for (const i of input.items) qty.set(i.variantId, Math.min(99, (qty.get(i.variantId) ?? 0) + i.quantity));
  const variantIds = [...qty.keys()];

  // Preços SEMPRE do banco (nunca do cliente)
  const { data: variants, error: vErr } = await admin
    .from("product_variants")
    .select("id, product_id, format, sku, price_cents, stock_quantity, is_active, products!inner(id, title, kind, is_active)")
    .in("id", variantIds);
  if (vErr) return fail("Não foi possível validar o carrinho.", 500);
  if (!variants || variants.length !== variantIds.length) return fail("Algum item do carrinho não está mais disponível.");

  let subtotal = 0;
  let hasPhysical = false;
  const digitalProducts: { productId: string; kind: string }[] = [];
  for (const v of variants) {
    const product = v.products;
    if (!v.is_active || !product.is_active) return fail(`"${product.title}" não está mais disponível.`);
    const q = qty.get(v.id)!;
    if (v.format === "digital" && q !== 1) return fail("Livros digitais: quantidade 1 por pedido.");
    if (v.format === "physical") {
      hasPhysical = true;
      if ((v.stock_quantity ?? 0) < q) return fail(`Estoque insuficiente de "${product.title}".`);
    } else {
      digitalProducts.push({ productId: product.id, kind: product.kind });
    }
    subtotal += v.price_cents * q;
  }

  // Não vende de novo um digital que a pessoa já tem
  if (digitalProducts.length > 0) {
    const bundleIds = digitalProducts.filter((d) => d.kind === "bundle").map((d) => d.productId);
    const { data: components } = bundleIds.length
      ? await admin.from("bundle_items").select("bundle_product_id, component_product_id").in("bundle_product_id", bundleIds)
      : { data: [] as { bundle_product_id: string; component_product_id: string }[] };
    const { data: owned } = await admin
      .from("user_library")
      .select("product_id")
      .eq("user_id", userId)
      .is("revoked_at", null);
    const ownedSet = new Set((owned ?? []).map((o) => o.product_id));
    for (const d of digitalProducts) {
      if (d.kind === "single" && ownedSet.has(d.productId)) return fail("Você já tem um dos livros digitais na sua biblioteca.");
      if (d.kind === "bundle") {
        const comps = (components ?? []).filter((c) => c.bundle_product_id === d.productId);
        if (comps.length > 0 && comps.every((c) => ownedSet.has(c.component_product_id))) {
          return fail("Você já tem todos os livros desse combo.");
        }
      }
    }
  }

  // Cupom (validado no servidor; a contagem definitiva acontece no pagamento)
  let discount = 0;
  let couponId: string | null = null;
  if (input.couponCode) {
    const { data: coupon } = await admin.from("coupons").select("*").eq("code", input.couponCode).maybeSingle();
    const now = Date.now();
    const invalid =
      !coupon ||
      !coupon.is_active ||
      (coupon.starts_at && Date.parse(coupon.starts_at) > now) ||
      (coupon.ends_at && Date.parse(coupon.ends_at) < now) ||
      (coupon.max_redemptions != null && coupon.redemptions_count >= coupon.max_redemptions) ||
      subtotal < coupon.min_order_cents;
    if (invalid) return fail("Cupom inválido ou expirado.");
    const { count } = await admin
      .from("coupon_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("coupon_id", coupon.id)
      .eq("user_id", userId);
    if ((count ?? 0) >= coupon.per_user_limit) return fail("Você já usou este cupom.");
    discount = coupon.type === "percent" ? Math.floor((subtotal * coupon.value) / 100) : Math.min(coupon.value, subtotal);
    couponId = coupon.id;
  }

  let shippingAddress: z.infer<typeof addressSchema> | null = null;
  if (hasPhysical) {
    if (!input.shippingAddress) return fail("Informe o endereço de entrega.");
    shippingAddress = input.shippingAddress;
  }
  const shipping = hasPhysical ? serverEnv.shippingFlatCents() : 0;
  const total = subtotal - discount + shipping;
  if (total < MIN_TOTAL_CENTS) return fail("Valor mínimo do pedido: R$ 1,00.");

  if (input.dryRun) {
    return NextResponse.json({ subtotal, discount, shipping, total });
  }

  // Limite de tentativas por usuário (vale para todas as instâncias: conta no banco)
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count: recent } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if ((recent ?? 0) >= MAX_ORDERS_PER_HOUR) return fail("Muitas tentativas de compra. Aguarde alguns minutos.", 429);

  const { data: order, error: oErr } = await admin
    .from("orders")
    .insert({
      user_id: userId,
      subtotal_cents: subtotal,
      discount_cents: discount,
      shipping_cents: shipping,
      total_cents: total,
      coupon_id: couponId,
      payment_provider: "mercadopago",
      idempotency_key: input.idempotencyKey,
      customer_email: typeof claims.email === "string" ? claims.email : null,
      customer_name: profile.full_name,
      shipping_address: shippingAddress,
      shipping_service: hasPhysical ? "Frete fixo" : null,
    })
    .select("id, order_number")
    .single();
  if (oErr || !order) return fail("Não foi possível criar o pedido.", 500);

  const { error: iErr } = await admin.from("order_items").insert(
    variants.map((v) => ({
      order_id: order.id,
      product_id: v.product_id,
      variant_id: v.id,
      format: v.format,
      product_title: v.products.title,
      sku: v.sku,
      quantity: qty.get(v.id)!,
      unit_price_cents: v.price_cents,
    })),
  );
  if (iErr) {
    await admin.from("orders").update({ status: "failed" }).eq("id", order.id);
    return fail("Não foi possível registrar os itens do pedido.", 500);
  }

  try {
    const pref = await createPreference({
      orderId: order.id,
      orderNumber: order.order_number,
      totalCents: total,
      payerEmail: typeof claims.email === "string" ? claims.email : null,
      siteUrl: SITE_URL,
    });
    await admin.from("orders").update({ provider_checkout_id: pref.id }).eq("id", order.id);
    return NextResponse.json({ orderId: order.id, url: pref.initPoint });
  } catch (e) {
    console.error("checkout: falha ao criar preferência", e instanceof Error ? e.message : e);
    await admin.from("orders").update({ status: "failed" }).eq("id", order.id);
    return fail("Pagamento indisponível no momento. Tente novamente em instantes.", 502);
  }
}
