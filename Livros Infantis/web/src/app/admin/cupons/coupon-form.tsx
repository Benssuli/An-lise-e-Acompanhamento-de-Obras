"use client";

import { useActionState } from "react";
import { FormStatus } from "@/components/admin/status";
import { createCoupon } from "./actions";

export function CouponForm() {
  const [state, action, pending] = useActionState(createCoupon, null);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4">
      <div><label className="label">Código</label><input name="code" className="input uppercase" required pattern="[A-Za-z0-9_-]{3,32}" /></div>
      <div><label className="label">Tipo</label>
        <select name="type" className="input"><option value="percent">% de desconto</option><option value="fixed">Valor fixo (R$)</option></select>
      </div>
      <div><label className="label">Valor</label><input name="value" className="input" required inputMode="decimal" placeholder="10" /></div>
      <div><label className="label">Pedido mínimo (R$)</label><input name="min_order" className="input" inputMode="decimal" placeholder="0" /></div>
      <div><label className="label">Usos totais (vazio = ilimitado)</label><input name="max_redemptions" type="number" min={1} className="input" /></div>
      <div><label className="label">Usos por cliente</label><input name="per_user_limit" type="number" min={1} defaultValue={1} className="input" /></div>
      <div><label className="label">Início (Brasília)</label><input name="starts_at" type="datetime-local" className="input" /></div>
      <div><label className="label">Fim (Brasília)</label><input name="ends_at" type="datetime-local" className="input" /></div>
      <div className="flex items-center gap-3 sm:col-span-4">
        <button className="btn-primary" disabled={pending}>Criar cupom</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}
