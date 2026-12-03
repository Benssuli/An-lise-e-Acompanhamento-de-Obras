"use client";

import { useActionState } from "react";
import { type ActionState, deleteAccount, updateMarketing, updateProfile } from "./actions";

function Status({ state }: { state: ActionState }) {
  if (!state) return null;
  return <p role="status" className={`text-sm ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</p>;
}

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label className="label" htmlFor="fullName">Nome</label>
        <input id="fullName" name="fullName" defaultValue={fullName} className="input" required maxLength={120} />
      </div>
      <div>
        <label className="label" htmlFor="phone">Telefone (opcional)</label>
        <input id="phone" name="phone" defaultValue={phone} className="input" inputMode="tel" maxLength={20} />
      </div>
      <button className="btn-primary" disabled={pending}>Salvar</button>
      <Status state={state} />
    </form>
  );
}

export function MarketingForm({ optIn }: { optIn: boolean }) {
  const [state, action, pending] = useActionState(updateMarketing, null);
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="marketing" defaultChecked={optIn} />
        Quero receber novidades e promoções por e-mail
      </label>
      <button className="btn-secondary" disabled={pending}>Salvar preferência</button>
      <Status state={state} />
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccount, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-gray-600">
        Apagamos seu login, perfil e biblioteca. Pedidos são mantidos sem nome, e-mail e endereço completo pelo prazo
        exigido pela legislação fiscal. Esta ação não pode ser desfeita e você perde o acesso aos PDFs comprados.
      </p>
      <label className="label" htmlFor="confirm">Digite EXCLUIR para confirmar</label>
      <input id="confirm" name="confirm" className="input max-w-xs" autoComplete="off" />
      <button className="inline-flex rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700" disabled={pending}>
        Excluir minha conta
      </button>
      <Status state={state} />
    </form>
  );
}
