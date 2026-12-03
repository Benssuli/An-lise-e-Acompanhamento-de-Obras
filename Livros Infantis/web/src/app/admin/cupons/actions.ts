"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminState } from "@/components/admin/status";
import { requireAdmin } from "@/lib/auth";

const optInt = (min: number) => z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).nullable());
// datetime-local é horário de Brasília (BRT, sem horário de verão desde 2019)
const optDate = z.preprocess(
  (v) => (typeof v === "string" && v ? new Date(`${v}:00-03:00`).toISOString() : null),
  z.string().nullable(),
);

const schema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/, "Código: 3–32 letras/números"),
    type: z.enum(["percent", "fixed"]),
    value: z.string().trim().regex(/^\d{1,6}([.,]\d{1,2})?$/, "Valor inválido"),
    min_order: z.string().trim().regex(/^(\d{1,6}([.,]\d{1,2})?)?$/, "Mínimo inválido"),
    max_redemptions: optInt(1),
    per_user_limit: z.preprocess((v) => Number(v || 1), z.number().int().min(1)),
    starts_at: optDate,
    ends_at: optDate,
  })
  .refine((c) => !c.starts_at || !c.ends_at || c.ends_at > c.starts_at, { message: "Fim precisa ser depois do início" });

const cents = (s: string) => Math.round(Number(s.replace(",", ".") || "0") * 100);

export async function createCoupon(_: AdminState, fd: FormData): Promise<AdminState> {
  const { supabase } = await requireAdmin("/admin/cupons");
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const c = parsed.data;
  const value = c.type === "percent" ? Math.round(Number(c.value.replace(",", "."))) : cents(c.value);
  if (value <= 0 || (c.type === "percent" && value > 100)) return { ok: false, message: "Percentual entre 1 e 100." };
  const { error } = await supabase.from("coupons").insert({
    code: c.code, type: c.type, value, min_order_cents: cents(c.min_order), max_redemptions: c.max_redemptions,
    per_user_limit: c.per_user_limit, starts_at: c.starts_at, ends_at: c.ends_at,
  });
  if (error) return { ok: false, message: error.code === "23505" ? "Esse código já existe." : "Não foi possível salvar." };
  revalidatePath("/admin/cupons");
  return { ok: true, message: "Cupom criado." };
}

export async function toggleCoupon(id: string, active: boolean) {
  const { supabase } = await requireAdmin("/admin/cupons");
  if (!z.uuid().safeParse(id).success) return;
  await supabase.from("coupons").update({ is_active: active }).eq("id", id);
  revalidatePath("/admin/cupons");
}
