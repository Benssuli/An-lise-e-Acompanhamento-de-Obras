import "server-only";

import { notFound, redirect } from "next/navigation";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createClient } from "@/lib/supabase/server";

export function safeNext(next: string | null | undefined, fallback = "/minha-biblioteca"): string {
  // Só caminhos internos: evita open redirect ("//evil.com", "https://...", "/\\evil")
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/** Claims verificados do JWT (ou null). */
export async function getClaims() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
}

export async function requireUser(next: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { supabase, claims, userId: claims.sub as string };
}

/** Usuário logado E com consentimento LGPD registrado. */
export async function requireConsentedUser(next: string) {
  const ctx = await requireUser(next);
  const { data: profile } = await ctx.supabase
    .from("profiles")
    .select("lgpd_consent_at, terms_version, privacy_version")
    .eq("id", ctx.userId)
    .maybeSingle();
  // Sem aceite, ou aceite de uma versão antiga dos documentos → pede de novo
  if (!profile?.lgpd_consent_at || profile.terms_version !== TERMS_VERSION || profile.privacy_version !== PRIVACY_VERSION) {
    redirect(`/consentimento?next=${encodeURIComponent(next)}`);
  }
  return ctx;
}

/** Admin: papel em user_roles + sessão com MFA (aal2). A RLS repete a checagem no banco. */
export async function requireAdmin(next = "/admin") {
  const ctx = await requireUser(next);
  if (ctx.claims.aal !== "aal2") redirect(`/conta/seguranca?next=${encodeURIComponent(next)}`);
  const { data: role } = await ctx.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (role?.role !== "admin") notFound();
  return ctx;
}
