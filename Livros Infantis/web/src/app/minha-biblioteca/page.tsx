import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { requireConsentedUser } from "@/lib/auth";
import { publicCatalogUrl } from "@/lib/env";
import { FULFILLMENT_LABEL, ORDER_STATUS_LABEL, formatBRL, formatDate } from "@/lib/format";
import { DownloadButton } from "./download-button";

export const metadata: Metadata = { title: "Minha biblioteca", robots: { index: false } };

export default async function Page() {
  const { supabase } = await requireConsentedUser("/minha-biblioteca");
  const [{ data: library }, { data: orders }] = await Promise.all([
    supabase
      .from("user_library")
      .select("id, product_id, download_count, last_downloaded_at, revoked_at, products(title, slug, cover_path)")
      .order("granted_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id, order_number, status, fulfillment_status, total_cents, tracking_code, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const active = (library ?? []).filter((l) => !l.revoked_at);

  return (
    <div className="space-y-10">
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Minha biblioteca</h1>
          <Link href="/colorir" className="btn-secondary">🎨 Modo Colorir</Link>
        </div>
        {active.length === 0 ? (
          <div className="card text-gray-600">
            Você ainda não tem livros digitais. <Link href="/" className="text-brand underline">Conhecer a loja</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {active.map((l) => {
              const cover = publicCatalogUrl(l.products?.cover_path);
              return (
                <li key={l.id} className="card flex flex-col gap-3 p-3">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-amber-50">
                    {cover ? <Image src={cover} alt="" fill sizes="25vw" className="object-cover" /> : <div className="flex h-full items-center justify-center text-5xl">🖍️</div>}
                  </div>
                  <p className="font-semibold leading-tight">{l.products?.title}</p>
                  <p className="text-xs text-gray-500">Baixado {l.download_count}× {l.last_downloaded_at ? `· último em ${formatDate(l.last_downloaded_at)}` : ""}</p>
                  <DownloadButton productId={l.product_id} />
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-xs text-gray-500">
          Cada download gera um link válido por 60 segundos. Limite de 10 downloads por hora. O PDF é identificado com o seu pedido.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">Meus pedidos</h2>
        {(orders ?? []).length === 0 ? (
          <p className="text-gray-600">Nenhum pedido ainda.</p>
        ) : (
          <ul className="card divide-y text-sm">
            {(orders ?? []).map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={`/pedido/${o.id}`} className="font-semibold hover:text-brand">Pedido #{o.order_number}</Link>
                <span>{formatDate(o.created_at)}</span>
                <span>{ORDER_STATUS_LABEL[o.status]}</span>
                {o.fulfillment_status && <span>{FULFILLMENT_LABEL[o.fulfillment_status]}{o.tracking_code ? ` · ${o.tracking_code}` : ""}</span>}
                <span className="font-semibold">{formatBRL(o.total_cents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
