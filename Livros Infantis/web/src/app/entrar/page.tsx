import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  const error = typeof sp.erro === "string" ? sp.erro : null;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-bold">Entrar</h1>
      {error && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Não foi possível concluir o login. Tente novamente.</p>}
      <LoginForm next={next} />
      <p className="mt-4 text-sm">
        <Link href="/recuperar-senha" className="text-brand underline">Esqueci minha senha</Link>
      </p>
      <p className="mt-2 text-sm text-gray-600">
        Ainda não tem conta?{" "}
        <Link href={`/cadastro?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">Criar conta</Link>
      </p>
    </div>
  );
}
