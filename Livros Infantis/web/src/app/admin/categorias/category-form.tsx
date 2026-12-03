"use client";

import { useActionState } from "react";
import { FormStatus } from "@/components/admin/status";
import { createCategory } from "./actions";

export function CategoryForm() {
  const [state, action, pending] = useActionState(createCategory, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4">
      <div><label className="label">Nome</label><input name="name" className="input" required maxLength={80} /></div>
      <div><label className="label">Slug</label><input name="slug" className="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></div>
      <div><label className="label">Ordem</label><input name="sort_order" type="number" defaultValue={0} className="input" /></div>
      <div><label className="label">Descrição</label><input name="description" className="input" maxLength={2000} /></div>
      <div className="flex items-center gap-3 sm:col-span-4">
        <button className="btn-primary" disabled={pending}>Criar categoria</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
