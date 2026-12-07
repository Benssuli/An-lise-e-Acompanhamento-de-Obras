"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { passwordSchema } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

export function NewPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) return setMsg({ ok: false, text: parsed.error.issues[0]?.message ?? "Senha inválida" });
    if (password !== confirm) return setMsg({ ok: false, text: "As senhas não conferem." });
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password: parsed.data });
    setBusy(false);
    if (error) {
      const text =
        error.code === "weak_password" ? "Senha fraca ou já vazada na internet. Escolha outra."
        : error.code === "same_password" ? "Use uma senha diferente da atual."
        : error.code === "reauthentication_needed" ? "Por segurança, entre de novo pelo link de recuperação e tente outra vez."
        : "Não foi possível trocar a senha.";
      return setMsg({ ok: false, text });
    }
    setMsg({ ok: true, text: "Senha alterada." });
    router.replace("/conta");
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <div>
        <label className="label" htmlFor="password">Nova senha</label>
        <input id="password" type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="mt-1 text-xs text-gray-500">Mínimo de 10 caracteres, com letras e números.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirm">Repita a senha</label>
        <input id="confirm" type="password" autoComplete="new-password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <button className="btn-primary w-full" disabled={busy}>Salvar nova senha</button>
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}
