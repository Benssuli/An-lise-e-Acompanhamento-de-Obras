"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { clearCart, removeFromCart, setQuantity, useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";

type Row = {
  id: string;
  format: "digital" | "physical";
  price_cents: number;
  stock_quantity: number | null;
  products: { title: string; slug: string } | null;
};

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const emptyAddress = { recipient: "", zip: "", street: "", number: "", complement: "", district: "", city: "", state: "SP" };

export function CartView({ loggedIn }: { loggedIn: boolean }) {
  const cart = useCart();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [coupon, setCoupon] = useState("");
  const [address, setAddress] = useState(emptyAddress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<string | null>(null);
  const [summary, setSummary] = useState<{ subtotal: number; discount: number; shipping: number; total: number } | null>(null);

  const ids = useMemo(() => cart.map((c) => c.variantId).sort().join(","), [cart]);
  const fingerprint = JSON.stringify([cart, coupon, address]);
  const [reviewed, setReviewed] = useState(fingerprint);
  if (summary && reviewed !== fingerprint) {
    setSummary(null);
    setReviewed(fingerprint);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      if (!ids) {
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      // Só para exibir; o servidor recalcula tudo no checkout
      const { data } = await createClient()
        .from("product_variants")
        .select("id, format, price_cents, stock_quantity, products(title, slug)")
        .in("id", ids.split(","));
      if (active) {
        setRows((data ?? []) as unknown as Row[]);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [ids]);

  const lines = cart
    .map((c) => ({ ...c, row: rows.find((r) => r.id === c.variantId) }))
    .filter((l) => l.row);
  const missing = !loading && cart.some((c) => !rows.find((r) => r.id === c.variantId));
  const subtotal = lines.reduce((s, l) => s + l.row!.price_cents * l.quantity, 0);
  const hasPhysical = lines.some((l) => l.row!.format === "physical");

  function payload(dryRun: boolean) {
    return JSON.stringify({
      idempotencyKey: (attempt.current ??= crypto.randomUUID()),
      items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      couponCode: coupon.trim(),
      shippingAddress: hasPhysical ? address : undefined,
      dryRun,
    });
  }

  async function call(dryRun: boolean) {
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload(dryRun) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    return { ok: !!res?.ok, body };
  }

  // 1º passo: o servidor calcula desconto, frete e total (nada é cobrado)
  async function review() {
    setError(null);
    setBusy(true);
    const { ok, body } = await call(true);
    setBusy(false);
    if (!ok || typeof body.total !== "number") {
      setError(body.error ?? "Não foi possível calcular o total.");
      return;
    }
    setSummary(body);
  }

  // 2º passo: cria o pedido com os mesmos dados e abre o Mercado Pago
  async function pay() {
    setError(null);
    setBusy(true);
    const { ok, body } = await call(false);
    if (!ok || typeof body.url !== "string") {
      setBusy(false);
      attempt.current = null;
      setSummary(null);
      setError(body.error ?? "Não foi possível iniciar o pagamento.");
      return;
    }
    clearCart();
    window.location.assign(body.url);
  }

  if (loading) return <p className="text-gray-500">Carregando…</p>;
  if (cart.length === 0)
    return (
      <div className="card text-center">
        Seu carrinho está vazio. <Link href="/" className="text-brand underline">Ver livrinhos</Link>
      </div>
    );

  return (
    <div className="space-y-6">
      {missing && <p className="rounded-xl bg-amber-50 p-3 text-sm">Algum item não está mais disponível e foi ignorado.</p>}
      <ul className="card divide-y">
        {lines.map((l) => (
          <li key={l.variantId} className="flex items-center gap-4 py-3">
            <div className="flex-1">
              <Link href={`/livros/${l.row!.products?.slug ?? ""}`} className="font-semibold hover:text-brand">{l.row!.products?.title}</Link>
              <p className="text-xs text-gray-500">{l.row!.format === "digital" ? "PDF para imprimir" : "Livro impresso"}</p>
            </div>
            {l.row!.format === "physical" ? (
              <input
                type="number"
                min={1}
                max={Math.max(1, Math.min(99, l.row!.stock_quantity ?? 1))}
                value={l.quantity}
                onChange={(e) => setQuantity(l.variantId, Number(e.target.value))}
                className="input w-20"
                aria-label="Quantidade"
              />
            ) : (
              <span className="w-20 text-center text-sm">1</span>
            )}
            <span className="w-24 text-right font-semibold">{formatBRL(l.row!.price_cents * l.quantity)}</span>
            <button className="text-sm text-red-700 underline" onClick={() => removeFromCart(l.variantId)}>Remover</button>
          </li>
        ))}
      </ul>

      {hasPhysical && (
        <div className="card grid gap-3 sm:grid-cols-6">
          <h2 className="font-semibold sm:col-span-6">Endereço de entrega</h2>
          {(
            [
              ["recipient", "Destinatário", "sm:col-span-4", "name"],
              ["zip", "CEP", "sm:col-span-2", "postal-code"],
              ["street", "Rua", "sm:col-span-4", "address-line1"],
              ["number", "Número", "sm:col-span-2", "off"],
              ["complement", "Complemento", "sm:col-span-2", "address-line2"],
              ["district", "Bairro", "sm:col-span-2", "off"],
              ["city", "Cidade", "sm:col-span-2", "address-level2"],
            ] as const
          ).map(([key, label, span, ac]) => (
            <div key={key} className={span}>
              <label className="label" htmlFor={key}>{label}</label>
              <input id={key} className="input" autoComplete={ac} value={address[key]} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} />
            </div>
          ))}
          <div className="sm:col-span-2">
            <label className="label" htmlFor="state">UF</label>
            <select id="state" className="input" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })}>
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          <p className="text-xs text-gray-500 sm:col-span-6">O frete aparece em &quot;Revisar total&quot;, antes do pagamento.</p>
        </div>
      )}

      <div className="card space-y-3">
        <div className="flex gap-2">
          <input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Cupom de desconto" className="input max-w-xs" maxLength={32} />
        </div>
        <p className="flex justify-between text-lg font-bold">
          <span>Subtotal</span>
          <span>{formatBRL(subtotal)}</span>
        </p>
        <p className="text-xs text-gray-500">O total final (com desconto e frete) é calculado pelo servidor e mostrado antes do pagamento.</p>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {summary && (
          <dl className="space-y-1 rounded-xl bg-gray-50 p-3 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(summary.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Desconto</dt><dd>− {formatBRL(summary.discount)}</dd></div>
            <div className="flex justify-between"><dt>Frete</dt><dd>{formatBRL(summary.shipping)}</dd></div>
            <div className="flex justify-between text-base font-bold"><dt>Total a pagar</dt><dd>{formatBRL(summary.total)}</dd></div>
          </dl>
        )}
        {loggedIn ? (
          summary ? (
            <button className="btn-primary w-full" disabled={busy} onClick={pay}>
              {busy ? "Abrindo pagamento…" : `Pagar ${formatBRL(summary.total)} com Pix ou cartão`}
            </button>
          ) : (
            <button className="btn-primary w-full" disabled={busy || lines.length === 0} onClick={() => { setReviewed(fingerprint); void review(); }}>
              {busy ? "Calculando…" : "Revisar total"}
            </button>
          )
        ) : (
          <Link href="/entrar?next=/carrinho" className="btn-primary w-full">Entrar para finalizar</Link>
        )}
      </div>
    </div>
  );
}
