import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, safeNext } from "@/lib/auth";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Termos e privacidade", robots: { index: false } };

async function accept(formData: FormData) {
  "use server";
  const parsed = z
    .object({ consent: z.literal("on"), marketing: z.enum(["on"]).optional(), next: z.string().max(500) })
    .safeParse({
      consent: formData.get("consent"),
      marketing: formData.get("marketing") ?? undefined,
      next: formData.get("next") ?? "",
    });
  const next = safeNext(parsed.success ? parsed.data.next : null);
  if (!parsed.success) redirect(`/consentimento?next=${encodeURIComponent(next)}&erro=1`);
  const { supabase } = await requireUser("/consentimento");
  const { error } = await supabase.rpc("accept_legal_terms", {
    p_terms_version: TERMS_VERSION,
    p_privacy_version: PRIVACY_VERSION,
    p_marketing: parsed.data.marketing === "on",
    p_source: "oauth_first_login",
  });
  if (error) redirect(`/consentimento?next=${encodeURIComponent(next)}&erro=1`);
  redirect(next);
}

export default async function Page({ searchParams }: PageProps<"/consentimento">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const { supabase, userId } = await requireUser(`/consentimento?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase
    .from("profiles")
    .select("lgpd_consent_at, terms_version, privacy_version")
    .eq("id", userId)
    .maybeSingle();
  const upToDate =
    profile?.lgpd_consent_at && profile.terms_version === TERMS_VERSION && profile.privacy_version === PRIVACY_VERSION;
  if (upToDate) redirect(next);

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold">Antes de continuar</h1>
      <p className="mb-6 text-gray-600">Para usar a loja, precisamos do seu aceite aos documentos abaixo.</p>
      {sp.erro && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Marque o aceite para continuar.</p>}
      <form action={accept} className="card space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>
            Li e aceito os <Link href="/termos" target="_blank" className="text-brand underline">Termos de Uso</Link> e a{" "}
            <Link href="/privacidade" target="_blank" className="text-brand underline">Política de Privacidade</Link> (versão {TERMS_VERSION}).
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="marketing" className="mt-1" />
          <span>Quero receber novidades e promoções por e-mail (opcional).</span>
        </label>
        <button type="submit" className="btn-primary w-full">Continuar</button>
      </form>
    </div>
  );
}
