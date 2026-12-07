import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Nova senha", robots: { index: false } };

export default async function Page() {
  await requireUser("/conta/senha");
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Definir nova senha</h1>
      <NewPasswordForm />
    </div>
  );
}
