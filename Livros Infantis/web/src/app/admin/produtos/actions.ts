"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminState } from "@/components/admin/status";
import { requireAdmin } from "@/lib/auth";

// Todas as escritas usam o cliente da SESSÃO do admin: a RLS (is_admin + aal2) é a
// verdadeira barreira; requireAdmin aqui só dá uma resposta amigável antes.

const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: só minúsculas, números e hífens");
const optInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).max(max).nullable());
const optText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable());

const productSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    slug,
    description: optText(10000),
    kind: z.enum(["single", "bundle"]),
    theme: optText(60),
    age_min: optInt(0, 18),
    age_max: optInt(0, 18),
    difficulty: z.preprocess((v) => (v === "" ? null : v), z.enum(["facil", "medio", "dificil"]).nullable()),
    page_count: optInt(1, 32000),
    paper_size: z.enum(["A4", "Letter"]),
    seo_title: optText(70),
    seo_description: optText(160),
    is_active: z.boolean(),
  })
  .refine((p) => p.age_min == null || p.age_max == null || p.age_min <= p.age_max, {
    message: "Idade mínima maior que a máxima",
  });

function readProduct(fd: FormData) {
  return productSchema.safeParse({
    ...Object.fromEntries(
      ["title", "slug", "description", "kind", "theme", "age_min", "age_max", "difficulty", "page_count", "paper_size", "seo_title", "seo_description"].map(
        (k) => [k, fd.get(k) ?? ""],
      ),
    ),
    is_active: fd.get("is_active") === "on",
  });
}

function dbError(e: { code?: string; message: string }): AdminState {
  if (e.code === "23505") return { ok: false, message: "Já existe um registro com esse slug/SKU/código." };
  if (e.code === "23514") return { ok: false, message: "Algum valor viola uma regra do banco (confira os campos)." };
  if (e.code === "42501") return { ok: false, message: "Sem permissão (sessão sem MFA?)." };
  return { ok: false, message: "Não foi possível salvar." };
}

export async function createProduct(_: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin("/admin/produtos");
  const parsed = readProduct(fd);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { data, error } = await supabase.from("products").insert({ ...parsed.data, is_active: false }).select("id").single();
  if (error) return dbError(error);
  revalidatePath("/admin/produtos");
  redirect(`/admin/produtos/${data.id}`);
}

export async function updateProduct(id: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin(`/admin/produtos/${id}`);
  const parsed = readProduct(fd);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  if (parsed.data.is_active) {
    // Não publica produto sem variante ativa (e, se tiver PDF à venda, sem arquivo)
    const [{ data: variants }, { data: file }] = await Promise.all([
      supabase.from("product_variants").select("format").eq("product_id", id).eq("is_active", true),
      supabase.from("product_files").select("product_id").eq("product_id", id).maybeSingle(),
    ]);
    if (!variants?.length) return { ok: false, message: "Cadastre ao menos uma variante ativa antes de publicar." };
    if (parsed.data.kind === "single" && variants.some((v) => v.format === "digital") && !file)
      return { ok: false, message: "Envie o PDF antes de publicar a versão digital." };
  }
  const { error } = await supabase.from("products").update(parsed.data).eq("id", id);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Produto salvo." };
}

const variantSchema = z
  .object({
    format: z.enum(["digital", "physical"]),
    sku: z.string().trim().regex(/^[A-Za-z0-9._-]{1,64}$/, "SKU inválido"),
    price: z.string().trim().regex(/^\d{1,6}([.,]\d{1,2})?$/, "Preço inválido (ex.: 29,90)"),
    compare_at: z.string().trim().regex(/^(\d{1,6}([.,]\d{1,2})?)?$/, "Preço 'de' inválido"),
    stock_quantity: optInt(0, 1_000_000),
    weight_grams: optInt(1, 100_000),
    is_active: z.boolean(),
  })
  .refine((v) => v.format === "digital" || (v.stock_quantity != null && v.weight_grams != null), {
    message: "Livro físico precisa de estoque e peso.",
  });

const toCents = (s: string) => Math.round(Number(s.replace(",", ".")) * 100);

export async function saveVariant(productId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin(`/admin/produtos/${productId}`);
  const parsed = variantSchema.safeParse({
    format: fd.get("format"),
    sku: fd.get("sku") ?? "",
    price: fd.get("price") ?? "",
    compare_at: fd.get("compare_at") ?? "",
    stock_quantity: fd.get("stock_quantity") ?? "",
    weight_grams: fd.get("weight_grams") ?? "",
    is_active: fd.get("is_active") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const v = parsed.data;
  const price_cents = toCents(v.price);
  const compare = v.compare_at ? toCents(v.compare_at) : null;
  if (compare != null && compare <= price_cents) return { ok: false, message: "O preço 'de' precisa ser maior que o preço atual." };
  const digital = v.format === "digital";
  const { error } = await supabase.from("product_variants").upsert(
    {
      product_id: productId,
      format: v.format,
      sku: v.sku,
      price_cents,
      compare_at_price_cents: compare,
      stock_quantity: digital ? null : v.stock_quantity,
      weight_grams: digital ? null : v.weight_grams,
      is_active: v.is_active,
    },
    { onConflict: "product_id,format" },
  );
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Variante salva." };
}

export async function saveCategories(productId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin(`/admin/produtos/${productId}`);
  const ids = z.array(z.uuid()).max(50).safeParse(fd.getAll("category"));
  if (!ids.success) return { ok: false, message: "Categorias inválidas" };
  const del = await supabase.from("product_categories").delete().eq("product_id", productId);
  if (del.error) return dbError(del.error);
  if (ids.data.length) {
    const ins = await supabase.from("product_categories").insert(ids.data.map((category_id) => ({ product_id: productId, category_id })));
    if (ins.error) return dbError(ins.error);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Categorias salvas." };
}

export async function saveBundle(productId: string, _: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin(`/admin/produtos/${productId}`);
  const ids = z.array(z.uuid()).max(50).safeParse(fd.getAll("component"));
  if (!ids.success) return { ok: false, message: "Itens inválidos" };
  const components = ids.data.filter((c) => c !== productId);
  const del = await supabase.from("bundle_items").delete().eq("bundle_product_id", productId);
  if (del.error) return dbError(del.error);
  if (components.length) {
    const ins = await supabase
      .from("bundle_items")
      .insert(components.map((component_product_id) => ({ bundle_product_id: productId, component_product_id })));
    if (ins.error) return dbError(ins.error);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Itens do combo salvos." };
}

const imagePath = (productId: string) => z.string().regex(new RegExp(`^${productId}/[A-Za-z0-9._-]{1,120}\\.(png|jpe?g|webp)$`));

/** Registra capa/prévias já enviadas pelo navegador ao bucket público. */
export async function saveImages(productId: string, cover: string | null, previews: string[]): Promise<AdminState> {
  const { supabase } = await requireAdmin(`/admin/produtos/${productId}`);
  const p = imagePath(productId);
  if (cover !== null && !p.safeParse(cover).success) return { ok: false, message: "Caminho de capa inválido" };
  if (previews.length > 3 || previews.some((x) => !p.safeParse(x).success)) return { ok: false, message: "Prévias inválidas" };
  const { error } = await supabase.from("products").update({ cover_path: cover, preview_paths: previews }).eq("id", productId);
  if (error) return dbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Imagens salvas." };
}

/**
 * Registra o PDF que o navegador enviou ao bucket privado. O servidor baixa o
 * arquivo e calcula tamanho e SHA-256 ele mesmo (não confia no cliente) e confere
 * a assinatura "%PDF-".
 */
export async function registerPdf(productId: string, path: string): Promise<AdminState> {
  const { supabase, userId } = await requireAdmin(`/admin/produtos/${productId}`);
  if (!new RegExp(`^${productId}/[A-Za-z0-9._-]{1,120}\\.pdf$`).test(path)) return { ok: false, message: "Caminho inválido" };
  const { data: blob, error } = await supabase.storage.from("private-books").download(path);
  if (error || !blob) return { ok: false, message: "Arquivo não encontrado no armazenamento." };
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    await supabase.storage.from("private-books").remove([path]);
    return { ok: false, message: "O arquivo não é um PDF válido." };
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { data: current } = await supabase.from("product_files").select("storage_path, version").eq("product_id", productId).maybeSingle();
  const row = { product_id: productId, storage_path: path, file_size_bytes: bytes.length, sha256, uploaded_by: userId, version: (current?.version ?? 0) + 1 };
  const { error: upErr } = await supabase.from("product_files").upsert(row, { onConflict: "product_id" });
  if (upErr) return dbError(upErr);
  if (current && current.storage_path !== path) await supabase.storage.from("private-books").remove([current.storage_path]);
  revalidatePath(`/admin/produtos/${productId}`);
  return { ok: true, message: `PDF registrado (versão ${row.version}, ${(bytes.length / 1048576).toFixed(1)} MB).` };
}
