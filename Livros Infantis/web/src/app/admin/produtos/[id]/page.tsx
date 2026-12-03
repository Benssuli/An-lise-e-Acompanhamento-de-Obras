import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { registerPdf, saveBundle, saveCategories, saveImages, saveVariant, updateProduct } from "../actions";
import { ProductForm } from "../product-form";
import { CheckboxListForm, ImagesForm, PdfForm, VariantForm } from "./sections";

export default async function EditProduct({ params }: PageProps<"/admin/produtos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireAdmin(`/admin/produtos/${id}`);
  const [{ data: p }, { data: cats }, { data: others }] = await Promise.all([
    supabase
      .from("products")
      .select("*, product_variants(*), product_categories(category_id), product_files(version, file_size_bytes, sha256), bundle_items!bundle_items_bundle_product_id_fkey(component_product_id)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("products").select("id, title").eq("kind", "single").neq("id", id).order("title"),
  ]);
  if (!p) notFound();
  const variant = (f: "digital" | "physical") => p.product_variants.find((v) => v.format === f);
  const base = p.slug.toUpperCase().slice(0, 50);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{p.title}</h1>
      <section className="card"><h2 className="mb-3 font-semibold">Dados do produto</h2>
        <ProductForm action={updateProduct.bind(null, id)} initial={p} />
      </section>
      <section className="card space-y-6"><h2 className="font-semibold">Variantes</h2>
        <div><h3 className="mb-2 text-sm font-medium">PDF digital</h3>
          <VariantForm action={saveVariant.bind(null, id)} format="digital" initial={variant("digital")} defaultSku={`${base}-PDF`} />
        </div>
        <div><h3 className="mb-2 text-sm font-medium">Livro físico</h3>
          <VariantForm action={saveVariant.bind(null, id)} format="physical" initial={variant("physical")} defaultSku={`${base}-IMP`} />
        </div>
      </section>
      {p.kind === "single" ? (
        <section className="card"><h2 className="mb-3 font-semibold">Arquivo PDF (privado)</h2>
          <PdfForm productId={id} current={p.product_files} register={registerPdf.bind(null, id)} />
        </section>
      ) : (
        <section className="card"><h2 className="mb-3 font-semibold">Livros do combo</h2>
          <p className="mb-2 text-xs text-gray-500">Quem compra o combo digital recebe o PDF de cada livro marcado.</p>
          <CheckboxListForm action={saveBundle.bind(null, id)} name="component" button="Salvar itens"
            options={(others ?? []).map((o) => ({ id: o.id, label: o.title }))}
            selected={p.bundle_items.map((b) => b.component_product_id)} />
        </section>
      )}
      <section className="card"><h2 className="mb-3 font-semibold">Imagens</h2>
        <ImagesForm productId={id} cover={p.cover_path} previews={p.preview_paths} save={saveImages.bind(null, id)} />
      </section>
      <section className="card"><h2 className="mb-3 font-semibold">Categorias</h2>
        <CheckboxListForm action={saveCategories.bind(null, id)} name="category" button="Salvar categorias"
          options={(cats ?? []).map((c) => ({ id: c.id, label: c.name }))}
          selected={p.product_categories.map((c) => c.category_id)} />
      </section>
    </div>
  );
}
