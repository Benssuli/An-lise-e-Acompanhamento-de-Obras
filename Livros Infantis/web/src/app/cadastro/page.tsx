import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/auth";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/cadastro">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null);
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-2 text-2xl font-bold">Criar conta</h1>
      <p className="mb-6 text-sm text-gray-600">A conta é do adulto responsável. Não pedimos nenhum dado das crianças.</p>
      <SignupForm next={next} />
      <p className="mt-6 text-sm text-gray-600">
        Já tem conta? <Link href={`/entrar?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">Entrar</Link>
      </p>
    </div>
  );
}
