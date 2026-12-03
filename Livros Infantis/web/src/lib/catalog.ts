import "server-only";

import { createClient } from "@/lib/supabase/server";

export type CatalogFilters = { q?: string; categoria?: string; idade?: number; dificuldade?: string; combos?: boolean };

const PRODUCT_FIELDS =
  "id, slug, title, theme, kind, age_min, age_max, difficulty, page_count, paper_size, cover_path, product_variants(id, format, price_cents, compare_at_price_cents, stock_quantity, is_active)";

export async function listCategories() {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, slug, name").order("sort_order").order("name");
  return data ?? [];
}

export async function listProducts(f: CatalogFilters) {
  const supabase = await createClient();
  const select = f.categoria
    ? `${PRODUCT_FIELDS}, product_categories!inner(categories!inner(slug))`
    : PRODUCT_FIELDS;
  let query = supabase.from("products").select(select).eq("is_active", true);
  if (f.categoria) query = query.eq("product_categories.categories.slug", f.categoria);
  if (f.q) query = query.textSearch("search_vector", f.q, { config: "portuguese", type: "websearch" });
  if (f.idade != null) query = query.or(`age_min.is.null,age_min.lte.${f.idade}`).or(`age_max.is.null,age_max.gte.${f.idade}`);
  if (f.dificuldade && ["facil", "medio", "dificil"].includes(f.dificuldade)) {
    query = query.eq("difficulty", f.dificuldade as "facil" | "medio" | "dificil");
  }
  if (f.combos) query = query.eq("kind", "bundle");
  const { data, error } = await query.order("created_at", { ascending: false }).limit(60);
  if (error) return [];
  return (data ?? []) as unknown as CatalogProduct[];
}

export type CatalogVariant = {
  id: string;
  format: "digital" | "physical";
  price_cents: number;
  compare_at_price_cents: number | null;
  stock_quantity: number | null;
  is_active: boolean;
};

export type CatalogProduct = {
  id: string;
  slug: string;
  title: string;
  theme: string | null;
  kind: "single" | "bundle";
  age_min: number | null;
  age_max: number | null;
  difficulty: string | null;
  page_count: number | null;
  paper_size: string;
  cover_path: string | null;
  product_variants: CatalogVariant[];
};

export async function getProductBySlug(slug: string) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(`${PRODUCT_FIELDS}, description, preview_paths, seo_title, seo_description, updated_at`)
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (!data) return null;
  const product = data as unknown as CatalogProduct & {
    description: string | null;
    preview_paths: string[];
    seo_title: string | null;
    seo_description: string | null;
    updated_at: string;
  };
  let components: { slug: string; title: string }[] = [];
  if (product.kind === "bundle") {
    const { data: items } = await supabase
      .from("bundle_items")
      .select("products!bundle_items_component_product_id_fkey(slug, title, is_active)")
      .eq("bundle_product_id", product.id);
    components = (items ?? [])
      .map((i) => i.products as unknown as { slug: string; title: string; is_active: boolean } | null)
      .filter((p): p is { slug: string; title: string; is_active: boolean } => !!p && p.is_active);
  }
  return { ...product, components };
}

export function cheapest(variants: CatalogVariant[]): CatalogVariant | null {
  return variants.filter((v) => v.is_active).sort((a, b) => a.price_cents - b.price_cents)[0] ?? null;
}
