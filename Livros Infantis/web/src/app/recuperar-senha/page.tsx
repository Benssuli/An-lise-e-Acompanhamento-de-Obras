import type { Metadata } from "next";
import { ResetRequestForm } from "./reset-form";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default function Page() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Recuperar senha</h1>
      <p className="text-sm text-gray-600">Informe o e-mail da conta. Enviaremos um link para você criar uma senha nova.</p>
      <ResetRequestForm />
    </div>
  );
}
