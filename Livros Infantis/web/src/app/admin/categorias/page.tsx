import { requireAdmin } from "@/lib/auth";
import { toggleCategory } from "./actions";
import { CategoryForm } from "./category-form";

export default async function AdminCategories() {
  const { supabase } = await requireAdmin("/admin/categorias");
  const { data } = await supabase.from("categories").select("*").order("sort_order");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Categorias</h1>
      <div className="card"><CategoryForm /></div>
      <ul className="divide-y text-sm">
        {(data ?? []).map((c) => (
          <li key={c.id} className={`flex items-center justify-between py-2 ${c.is_active ? "" : "text-gray-400"}`}>
            <span>{c.sort_order} · <strong>{c.name}</strong> <span className="text-gray-500">/{c.slug}</span></span>
            <form action={toggleCategory.bind(null, c.id, !c.is_active)}>
              <button className="text-xs underline">{c.is_active ? "Desativar" : "Ativar"}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
