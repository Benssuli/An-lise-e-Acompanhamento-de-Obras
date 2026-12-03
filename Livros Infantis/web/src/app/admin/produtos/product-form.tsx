"use client";

import { useActionState } from "react";
import { type AdminState, FormStatus } from "@/components/admin/status";

export type ProductValues = {
  title: string; slug: string; description: string | null; kind: "single" | "bundle"; theme: string | null;
  age_min: number | null; age_max: number | null; difficulty: string | null; page_count: number | null;
  paper_size: "A4" | "Letter"; seo_title: string | null; seo_description: string | null; is_active: boolean;
};

const EMPTY: ProductValues = {
  title: "", slug: "", description: null, kind: "single", theme: null, age_min: null, age_max: null,
  difficulty: null, page_count: null, paper_size: "A4", seo_title: null, seo_description: null, is_active: false,
};

function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function ProductForm({
  action: serverAction,
  initial,
  isNew,
}: {
  action: (s: AdminState, fd: FormData) => Promise<AdminState>;
  initial?: ProductValues;
  isNew?: boolean;
}) {
  const [state, action, pending] = useActionState(serverAction, null);
  const v = initial ?? EMPTY;
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="title">Título</label>
        <input
          id="title" name="title" className="input" required maxLength={160} defaultValue={v.title}
          onBlur={(e) => {
            const s = e.currentTarget.form?.elements.namedItem("slug") as HTMLInputElement | null;
            if (s && !s.value) s.value = slugify(e.currentTarget.value);
          }}
        />
      </div>
      <div>
        <label className="label" htmlFor="slug">Slug (endereço)</label>
        <input id="slug" name="slug" className="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={v.slug} />
      </div>
      <div>
        <label className="label" htmlFor="kind">Tipo</label>
        <select id="kind" name="kind" className="input" defaultValue={v.kind} disabled={!isNew}>
          <option value="single">Livro</option>
          <option value="bundle">Combo (kit de livros)</option>
        </select>
        {!isNew && <input type="hidden" name="kind" value={v.kind} />}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Descrição</label>
        <textarea id="description" name="description" className="input min-h-28" maxLength={10000} defaultValue={v.description ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="theme">Tema</label>
        <input id="theme" name="theme" className="input" maxLength={60} defaultValue={v.theme ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="difficulty">Dificuldade</label>
        <select id="difficulty" name="difficulty" className="input" defaultValue={v.difficulty ?? ""}>
          <option value="">—</option>
          <option value="facil">Fácil</option>
          <option value="medio">Médio</option>
          <option value="dificil">Difícil</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="age_min">Idade mínima</label>
        <input id="age_min" name="age_min" type="number" min={0} max={18} className="input" defaultValue={v.age_min ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="age_max">Idade máxima</label>
        <input id="age_max" name="age_max" type="number" min={0} max={18} className="input" defaultValue={v.age_max ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="page_count">Nº de páginas</label>
        <input id="page_count" name="page_count" type="number" min={1} className="input" defaultValue={v.page_count ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="paper_size">Papel</label>
        <select id="paper_size" name="paper_size" className="input" defaultValue={v.paper_size}>
          <option value="A4">A4</option>
          <option value="Letter">Carta (Letter)</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="seo_title">Título SEO (até 70)</label>
        <input id="seo_title" name="seo_title" className="input" maxLength={70} defaultValue={v.seo_title ?? ""} />
      </div>
      <div>
        <label className="label" htmlFor="seo_description">Descrição SEO (até 160)</label>
        <input id="seo_description" name="seo_description" className="input" maxLength={160} defaultValue={v.seo_description ?? ""} />
      </div>
      {!isNew && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="is_active" defaultChecked={v.is_active} /> Publicado (visível na loja)
        </label>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary" disabled={pending}>{isNew ? "Criar rascunho" : "Salvar"}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
