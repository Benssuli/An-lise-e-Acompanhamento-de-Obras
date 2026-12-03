import "server-only";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export function maskEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return "cliente";
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}${"*".repeat(Math.max(1, Math.min(6, user.length - 2)))}@${domain}`;
}

export function stampedPath(userId: string, productId: string): string {
  return `stamped/${userId}/${productId}.pdf`;
}

/**
 * Gera cópias personalizadas ("Licenciado para …, Pedido #N") dos PDFs de um pedido pago.
 * Não bloqueia a venda: se um arquivo falhar (ex.: PDF protegido), o download usa o original.
 */
export async function stampOrderPdfs(admin: SupabaseClient<Database>, orderId: string): Promise<void> {
  const { data: order } = await admin
    .from("orders")
    .select("order_number, user_id, customer_email")
    .eq("id", orderId)
    .maybeSingle();
  if (!order?.user_id) return;

  const { data: library } = await admin
    .from("user_library")
    .select("product_id")
    .eq("order_id", orderId)
    .is("revoked_at", null);
  const productIds = (library ?? []).map((l) => l.product_id);
  if (productIds.length === 0) return;

  const { data: files } = await admin.from("product_files").select("product_id, storage_path").in("product_id", productIds);
  const label = `Licenciado para ${maskEmail(order.customer_email)} · Pedido #${order.order_number} · uso pessoal, proibida a redistribuição`;

  for (const file of files ?? []) {
    try {
      const { data: blob, error } = await admin.storage.from("private-books").download(file.storage_path);
      if (error || !blob) continue;
      const pdf = await PDFDocument.load(await blob.arrayBuffer());
      const font = await pdf.embedFont(StandardFonts.Helvetica);
      for (const page of pdf.getPages()) {
        const { width } = page.getSize();
        const size = 7;
        const textWidth = font.widthOfTextAtSize(label, size);
        page.drawText(label, {
          x: Math.max(12, (width - textWidth) / 2),
          y: 10,
          size,
          font,
          color: rgb(0.45, 0.45, 0.45),
          opacity: 0.8,
        });
      }
      pdf.setProducer("Livros Infantis");
      pdf.setSubject(label);
      const bytes = await pdf.save();
      await admin.storage
        .from("private-books")
        .upload(stampedPath(order.user_id, file.product_id), bytes, { contentType: "application/pdf", upsert: true });
    } catch {
      // segue para o próximo arquivo; o download cai no original
    }
  }
}
