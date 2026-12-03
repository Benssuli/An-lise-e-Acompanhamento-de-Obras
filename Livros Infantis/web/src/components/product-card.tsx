import Image from "next/image";
import Link from "next/link";
import { type CatalogProduct, cheapest } from "@/lib/catalog";
import { publicCatalogUrl } from "@/lib/env";
import { DIFFICULTY_LABEL, ageLabel, formatBRL } from "@/lib/format";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const cover = publicCatalogUrl(product.cover_path);
  const price = cheapest(product.product_variants);
  const formats = new Set(product.product_variants.filter((v) => v.is_active).map((v) => v.format));
  return (
    <Link href={`/livros/${product.slug}`} className="card group flex flex-col gap-3 p-3 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-amber-50">
        {cover ? (
          <Image src={cover} alt={`Capa de ${product.title}`} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl">🖍️</div>
        )}
        {product.kind === "bundle" && (
          <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">Combo</span>
        )}
      </div>
      <div className="flex-1">
        <h3 className="font-semibold leading-tight group-hover:text-brand">{product.title}</h3>
        <p className="mt-1 text-xs text-gray-500">
          {[ageLabel(product.age_min, product.age_max), product.difficulty ? DIFFICULTY_LABEL[product.difficulty] : null, product.page_count ? `${product.page_count} páginas` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold">{price ? `a partir de ${formatBRL(price.price_cents)}` : "Indisponível"}</span>
        <span className="text-xs text-gray-500">{[formats.has("digital") && "PDF", formats.has("physical") && "Impresso"].filter(Boolean).join(" + ")}</span>
      </div>
    </Link>
  );
}
