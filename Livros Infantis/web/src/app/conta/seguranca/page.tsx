import type { Metadata } from "next";
import { requireUser, safeNext } from "@/lib/auth";
import { MfaPanel } from "./mfa-panel";

export const metadata: Metadata = { title: "Verificação em duas etapas", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/conta/seguranca">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, "/conta");
  await requireUser(`/conta/seguranca?next=${encodeURIComponent(next)}`);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-2 text-2xl font-bold">Verificação em duas etapas</h1>
      <p className="mb-6 text-sm text-gray-600">
        Use um app autenticador (Google Authenticator, Microsoft Authenticator, 1Password etc.). Obrigatória para a
        área administrativa.
      </p>
      <MfaPanel next={next} />
    </div>
  );
}
