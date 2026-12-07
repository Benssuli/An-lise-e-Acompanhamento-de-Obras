import type { Metadata } from "next";
import Link from "next/link";
import { requireConsentedUser } from "@/lib/auth";
import { DeleteAccountForm, MarketingForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default async function Page() {
  const { supabase, userId, claims } = await requireConsentedUser("/conta");
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, marketing_opt_in, lgpd_consent_at, terms_version")
    .eq("id", userId)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Minha conta</h1>
        <form action="/auth/sair" method="post">
          <button className="btn-secondary">Sair</button>
        </form>
      </div>
      <section className="card space-y-3">
        <h2 className="font-semibold">Dados pessoais</h2>
        <p className="text-sm text-gray-600">E-mail: {String(claims.email ?? "")}</p>
        <ProfileForm fullName={profile?.full_name ?? ""} phone={profile?.phone ?? ""} />
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Segurança</h2>
        <p className="text-sm text-gray-600">Ative a verificação em duas etapas com um app autenticador.</p>
        <Link href="/conta/seguranca" className="btn-secondary">Verificação em duas etapas</Link>
          <Link href="/conta/senha" className="btn-secondary">Trocar senha</Link>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Comunicações</h2>
        <MarketingForm optIn={profile?.marketing_opt_in ?? false} />
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Seus dados (LGPD)</h2>
        <p className="text-sm text-gray-600">
          Termos aceitos em {profile?.lgpd_consent_at ? new Date(profile.lgpd_consent_at).toLocaleDateString("pt-BR") : "—"} (versão{" "}
          {profile?.terms_version ?? "—"}).
        </p>
        <a href="/api/conta/exportar" className="btn-secondary">Baixar meus dados (JSON)</a>
      </section>
      <section className="card space-y-3 border-red-200">
        <h2 className="font-semibold text-red-700">Excluir conta</h2>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
