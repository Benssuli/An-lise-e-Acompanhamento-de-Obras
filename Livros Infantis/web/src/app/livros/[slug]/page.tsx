import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/catalog";
import { SITE_URL, publicCatalogUrl } from "@/lib/env";
import { DIFFICULTY_LABEL, ageLabel, formatBRL } from "@/lib/format";
import { AddToCart } from "./add-to-cart";

export async function generateMetadata({ params }: PageProps<"/livros/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Livro não encontrado" };
  const cover = publicCatalogUrl(product.cover_path);
  return {
    title: product.seo_title ?? product.title,
    description: product.seo_description ?? product.description?.slice(0, 160) ?? undefined,
    alternates: { canonical: `/livros/${product.slug}` },
    openGraph: { title: product.title, images: cover ? [cover] : undefined, type: "website" },
  };
}

export default async function Page({ params }: PageProps<"/livros/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const cover = publicCatalogUrl(product.cover_path);
  const previews = product.preview_paths.map((p) => publicCatalogUrl(p)).filter((u): u is string => !!u);
  const variants = product.product_variants.filter((v) => v.is_active).sort((a, b) => (a.format === "digital" ? -1 : 1) - (b.format === "digital" ? -1 : 1));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description ?? undefined,
    image: cover ?? undefined,
    url: `${SITE_URL}/livros/${product.slug}`,
    offers: variants.map((v) => ({
      "@type": "Offer",
      priceCurrency: "BRL",
      price: (v.price_cents / 100).toFixed(2),
      availability:
        v.format === "physical" && (v.stock_quantity ?? 0) <= 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      name: v.format === "digital" ? "PDF para imprimir" : "Livro impresso",
    })),
  };

  return (
    <article className="grid gap-8 lg:grid-cols-2">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="space-y-3">
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-amber-50">
          {cover ? (
            <Image src={cover} alt={`Capa de ${product.title}`} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-7xl">🖍️</div>
          )}
        </div>
        {previews.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold text-gray-600">Prévia de páginas (com marca d&apos;água)</h2>
            <div className="grid grid-cols-3 gap-2">
              {previews.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="relative aspect-[3/4] overflow-hidden rounded-xl border bg-white">
                  <Image src={src} alt={`Prévia ${i + 1} de ${product.title}`} fill sizes="20vw" className="object-contain" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-5">
        <div>
          {product.kind === "bundle" && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">Combo</span>}
          <h1 className="mt-2 text-3xl font-extrabold">{product.title}</h1>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {[
              ageLabel(product.age_min, product.age_max),
              product.theme,
              product.difficulty ? `Dificuldade: ${DIFFICULTY_LABEL[product.difficulty]}` : null,
              product.page_count ? `${product.page_count} páginas` : null,
              `Papel ${product.paper_size === "Letter" ? "Carta" : "A4"}`,
            ]
              .filter(Boolean)
              .map((t) => (
                <li key={t} className="rounded-full bg-gray-100 px-3 py-1">{t}</li>
              ))}
          </ul>
        </div>

        {product.description && <p className="whitespace-pre-line text-gray-700">{product.description}</p>}

        {product.components.length > 0 && (
          <div className="card">
            <h2 className="mb-2 font-semibold">Este combo inclui</h2>
            <ul className="list-inside list-disc text-sm">
              {product.components.map((c) => (
                <li key={c.slug}><Link href={`/livros/${c.slug}`} className="text-brand underline">{c.title}</Link></li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-3">
          {variants.map((v) => {
            const outOfStock = v.format === "physical" && (v.stock_quantity ?? 0) <= 0;
            return (
              <div key={v.id} className="card flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold">{v.format === "digital" ? "📄 PDF para imprimir" : "📦 Livro impresso"}</p>
                  <p className="text-xs text-gray-500">
                    {v.format === "digital" ? "Download imediato após o pagamento, acesso na sua biblioteca" : outOfStock ? "Esgotado" : "Enviado pelos Correios"}
                  </p>
                </div>
                <div className="text-right">
                  {v.compare_at_price_cents && <p className="text-xs text-gray-400 line-through">{formatBRL(v.compare_at_price_cents)}</p>}
                  <p className="text-lg font-bold">{formatBRL(v.price_cents)}</p>
                  <AddToCart variantId={v.id} digital={v.format === "digital"} disabled={outOfStock} />
                </div>
              </div>
            );
          })}
          {variants.length === 0 && <p className="text-gray-600">Indisponível no momento.</p>}
        </div>
        <p className="text-xs text-gray-500">
          Arquivos digitais são para uso pessoal e familiar. Veja a <Link href="/termos" className="underline">política de reembolso</Link>.
        </p>
      </div>
    </article>
  );
}
