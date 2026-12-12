import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { SITE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = ["", "/natal-da-ciranda", "/colorir", "/termos", "/privacidade"].map((p) => ({ url: `${SITE_URL}${p}` }));
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return base;
  // Cliente anônimo: a RLS devolve só produtos publicados
  const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data } = await supabase.from("products").select("slug, updated_at").eq("is_active", true);
  return [...base, ...(data ?? []).map((p) => ({ url: `${SITE_URL}/livros/${p.slug}`, lastModified: p.updated_at }))];
}
