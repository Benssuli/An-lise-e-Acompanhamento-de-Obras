"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminState } from "@/components/admin/status";
import { requireAdmin } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido"),
  description: z.string().trim().max(2000),
  sort_order: z.preprocess((v) => Number(v || 0), z.number().int().min(-1000).max(1000)),
});

export async function createCategory(_: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin("/admin/categorias");
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { error } = await supabase.from("categories").insert({ ...parsed.data, description: parsed.data.description || null });
  if (error) return { ok: false, message: error.code === "23505" ? "Esse slug já existe." : "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Categoria criada." };
}

export async function toggleCategory(id: string, active: boolean) {
  const { supabase } = await requireAdmin("/admin/categorias");
  if (!z.uuid().safeParse(id).success) return;
  await supabase.from("categories").update({ is_active: active }).eq("id", id);
  revalidatePath("/", "layout");
}
