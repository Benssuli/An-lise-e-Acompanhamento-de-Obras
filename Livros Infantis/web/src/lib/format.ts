const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatBRL(cents: number | null | undefined): string {
  return brl.format((cents ?? 0) / 100);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(
    new Date(iso),
  );
}

export const DIFFICULTY_LABEL: Record<string, string> = { facil: "Fácil", medio: "Médio", dificil: "Difícil" };

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando pagamento",
  paid: "Pago",
  failed: "Pagamento recusado",
  cancelled: "Cancelado",
  refunded: "Estornado",
  chargeback: "Contestado",
};

export const FULFILLMENT_LABEL: Record<string, string> = {
  unfulfilled: "Aguardando envio",
  processing: "Em preparação",
  shipped: "Enviado",
  delivered: "Entregue",
  returned: "Devolvido",
};

export function ageLabel(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null) return `${min} a ${max} anos`;
  return min != null ? `a partir de ${min} anos` : `até ${max} anos`;
}

export const FORMAT_LABEL: Record<string, string> = { digital: "PDF digital", physical: "Livro físico" };
