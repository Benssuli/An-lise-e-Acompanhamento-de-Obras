"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireConsentedUser } from "@/lib/auth";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActionState = { ok: boolean; message: string } | null;

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Nome muito curto").max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s().-]/g, ""))
    .refine((v) => v === "" || /^\+?[0-9]{10,15}$/.test(v), "Telefone inválido (DDD + número)"),
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse({ fullName: formData.get("fullName"), phone: formData.get("phone") ?? "" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { supabase, userId } = await requireConsentedUser("/conta");
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone || null })
    .eq("id", userId);
  if (error) return { ok: false, message: "Não foi possível salvar." };
  revalidatePath("/conta");
  return { ok: true, message: "Dados atualizados." };
}

export async function updateMarketing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireConsentedUser("/conta");
  const { error } = await supabase.rpc("accept_legal_terms", {
    p_terms_version: TERMS_VERSION,
    p_privacy_version: PRIVACY_VERSION,
    p_marketing: formData.get("marketing") === "on",
    p_source: "account_settings",
  });
  if (error) return { ok: false, message: "Não foi possível salvar." };
  revalidatePath("/conta");
  return { ok: true, message: "Preferência registrada." };
}

/**
 * Exclusão de conta (LGPD art. 18, VI): registra a solicitação, anonimiza o que
 * precisa ser guardado por obrigação fiscal, apaga cópias personalizadas dos PDFs
 * e remove o usuário do Auth (perfil e biblioteca caem em cascata).
 */
export async function deleteAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (formData.get("confirm") !== "EXCLUIR") return { ok: false, message: 'Digite EXCLUIR para confirmar.' };
  const { supabase, userId } = await requireConsentedUser("/conta");

  // Pedido físico pago e ainda não entregue: precisa terminar antes (endereço em uso)
  const { data: open } = await supabase
    .from("orders")
    .select("id")
    .eq("status", "paid")
    .in("fulfillment_status", ["unfulfilled", "processing", "shipped"])
    .limit(1);
  if (open && open.length > 0) {
    return { ok: false, message: "Há um pedido físico em andamento. Aguarde a entrega ou fale conosco." };
  }

  const admin = createAdminClient();
  const { data: request, error: reqError } = await admin
    .from("lgpd_requests")
    .insert({ user_id: userId, request_type: "delete", status: "processing" })
    .select("id")
    .single();
  if (reqError || !request) return { ok: false, message: "Já existe uma solicitação em andamento ou ocorreu um erro." };

  const { error: anonError } = await admin.rpc("anonymize_user_data", { p_user_id: userId });
  if (anonError) return { ok: false, message: "Não foi possível concluir agora. Tente mais tarde." };

  // Cópias com marca d'água personalizada (contêm e-mail mascarado e nº do pedido)
  const { data: files } = await admin.storage.from("private-books").list(`stamped/${userId}`, { limit: 1000 });
  if (files && files.length > 0) {
    await admin.storage.from("private-books").remove(files.map((f) => `stamped/${userId}/${f.name}`));
  }

  await admin
    .from("lgpd_requests")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", request.id);

  const { error: delError } = await admin.auth.admin.deleteUser(userId);
  if (delError) return { ok: false, message: "Dados anonimizados, mas a exclusão do login falhou. Fale conosco." };

  await supabase.auth.signOut();
  redirect("/?conta=excluida");
}
