import type { Metadata } from "next";
import { getClaims } from "@/lib/auth";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Carrinho", robots: { index: false } };

export default async function Page() {
  const claims = await getClaims();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-2xl font-bold">Carrinho</h1>
      <CartView loggedIn={!!claims} />
    </div>
  );
}
