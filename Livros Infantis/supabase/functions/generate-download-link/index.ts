// Edge Function: generate-download-link
// 1. Valida o JWT do usuário (no código; verify_jwt = false com as chaves novas)
// 2. public.register_download(): posse + rate limit 10/h + contagem + auditoria (atômico)
// 3. Signed URL de 60 s (prefere a cópia com marca d'água personalizada, se existir)
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIGNED_URL_TTL = 60;

function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    const keys = JSON.parse(raw) as Record<string, string>;
    const key = keys["default"] ?? Object.values(keys)[0];
    if (key) return key;
  }
  const single = Deno.env.get("SUPABASE_SECRET_KEY");
  if (single) return single;
  throw new Error("Chave secreta indisponível no ambiente da função");
}

// Origens do site autorizadas (secret ALLOWED_ORIGINS, separado por vírgula)
const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:3000")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

function corsHeaders(origin: string | null): Record<string, string> {
  const h: Record<string, string> = { Vary: "Origin" };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Headers"] = "authorization, apikey, content-type, x-client-info";
    h["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin_not_allowed" }, 403, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || token.startsWith("sb_")) return json({ error: "unauthorized" }, 401, origin);

  let productId: unknown;
  try {
    productId = (await req.json())?.productId;
  } catch {
    return json({ error: "invalid_body" }, 400, origin);
  }
  if (typeof productId !== "string" || !UUID.test(productId)) return json({ error: "invalid_product" }, 400, origin);

  const admin = createClient(SUPABASE_URL, secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // Valida o token no servidor de Auth (assinatura, expiração e sessão ativa)
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: "unauthorized" }, 401, origin);

  const salt = Deno.env.get("IP_HASH_SALT") ?? "";
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const ipHash = salt && ip ? await sha256Hex(`${salt}:${ip}`) : null;

  const { data, error } = await admin.rpc("register_download", {
    p_user_id: user.id,
    p_product_id: productId,
    p_ip_hash: ipHash,
    p_user_agent: (req.headers.get("user-agent") ?? "").slice(0, 500),
  });
  if (error) return json({ error: "internal_error" }, 500, origin);

  const row = Array.isArray(data) ? data[0] : data;
  switch (row?.status) {
    case "not_entitled":
      return json({ error: "not_entitled" }, 403, origin);
    case "rate_limited":
      return json({ error: "rate_limited", message: "Limite de 10 downloads por hora atingido." }, 429, origin);
    case "file_missing":
      return json({ error: "file_missing" }, 404, origin);
    case "ok":
      break;
    default:
      return json({ error: "internal_error" }, 500, origin);
  }

  const { data: product } = await admin.from("products").select("slug").eq("id", productId).maybeSingle();
  const fileName = `${product?.slug ?? "livro"}.pdf`;
  const bucket = admin.storage.from("private-books");

  let signed = await bucket.createSignedUrl(`stamped/${user.id}/${productId}.pdf`, SIGNED_URL_TTL, { download: fileName });
  if (signed.error || !signed.data?.signedUrl) {
    signed = await bucket.createSignedUrl(row.storage_path, SIGNED_URL_TTL, { download: fileName });
  }
  if (signed.error || !signed.data?.signedUrl) return json({ error: "sign_failed" }, 500, origin);

  return json({ url: signed.data.signedUrl, expiresIn: SIGNED_URL_TTL }, 200, origin);
});
