"use client";

import { useActionState } from "react";
import { type AdminState, FormStatus } from "@/components/admin/status";
import { FULFILLMENT_LABEL } from "@/lib/format";

export function OrderForm({
  action: a, initial,
}: {
  action: (s: AdminState, fd: FormData) => Promise<AdminState>;
  initial: { fulfillment_status: string | null; shipping_service: string | null; tracking_code: string | null; needs_review: boolean };
}) {
  const [state, action, pending] = useActionState(a, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 text-sm">
      {initial.fulfillment_status !== null && (
        <>
          <select name="fulfillment_status" className="input w-auto" defaultValue={initial.fulfillment_status}>
            {Object.entries(FULFILLMENT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input name="shipping_service" className="input w-32" placeholder="Transportadora" defaultValue={initial.shipping_service ?? ""} maxLength={60} />
          <input name="tracking_code" className="input w-36" placeholder="Rastreio" defaultValue={initial.tracking_code ?? ""} maxLength={64} />
        </>
      )}
      {initial.fulfillment_status === null && <input type="hidden" name="fulfillment_status" value="unfulfilled" />}
      <label className="flex items-center gap-1">
        <input type="checkbox" name="needs_review" defaultChecked={initial.needs_review} /> revisar
      </label>
      <button className="btn-secondary" disabled={pending}>Salvar</button>
      <FormStatus state={state} />
    </form>
  );
}
