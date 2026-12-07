"use client";

import { useState } from "react";
import { z } from "zod";
import { Turnstile, captchaEnabled } from "@/components/turnstile";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export function ResetRequestForm() {
  const [email, setEmail] = useState("");
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = z.email().max(254).safeParse(email.trim());
    if (!parsed.success) return setMsg({ ok: false, text: "Informe um e-mail válido." });
    setBusy(true);
    const { error } = await createClient().auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent("/conta/senha")}`,
      captchaToken: captcha ?? undefined,
    });
    setBusy(false);
    // Mesma resposta exista ou não a conta (evita enumeração)
    setMsg(
      error?.status === 429
        ? { ok: false, text: "Muitas tentativas. Aguarde alguns minutos." }
        : { ok: true, text: "Se houver uma conta com esse e-mail, enviamos o link para criar uma nova senha." },
    );
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <Turnstile onToken={setCaptcha} />
      <button className="btn-primary w-full" disabled={busy || (captchaEnabled && !captcha)}>Enviar link</button>
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </form>
  );
}
