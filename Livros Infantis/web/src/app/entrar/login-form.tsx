"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { Turnstile, captchaEnabled } from "@/components/turnstile";
import { SITE_URL } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

const emailSchema = z.email("E-mail inválido").max(254);

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const callback = `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`;
  const captchaMissing = captchaEnabled && !captcha;

  async function withPassword(e: React.FormEvent) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success || password.length < 8) {
      setMsg({ type: "err", text: "Informe e-mail e senha válidos." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithPassword({
      email: parsed.data,
      password,
      options: { captchaToken: captcha ?? undefined },
    });
    setBusy(false);
    if (error) {
      // Mensagem genérica: não revela se o e-mail existe
      setMsg({ type: "err", text: "E-mail ou senha incorretos, ou e-mail ainda não confirmado." });
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function withMagicLink() {
    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success) {
      setMsg({ type: "err", text: "Informe um e-mail válido." });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: parsed.data,
      // Só contas existentes: o cadastro (com aceite dos termos) é feito em /cadastro
      options: { emailRedirectTo: callback, shouldCreateUser: false, captchaToken: captcha ?? undefined },
    });
    setBusy(false);
    // Mesma resposta em sucesso ou erro (evita enumeração de contas)
    setMsg(
      error && error.status === 429
        ? { type: "err", text: "Muitas tentativas. Aguarde alguns minutos." }
        : { type: "ok", text: "Se houver uma conta com esse e-mail, enviamos um link de acesso." },
    );
  }

  async function withGoogle() {
    setBusy(true);
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback } });
    if (error) {
      setBusy(false);
      setMsg({ type: "err", text: "Login com Google indisponível no momento." });
    }
  }

  return (
    <div className="card space-y-4">
      <button type="button" onClick={withGoogle} disabled={busy} className="btn-secondary w-full">
        Entrar com Google
      </button>
      <div className="text-center text-xs uppercase tracking-wide text-gray-400">ou</div>
      <form onSubmit={withPassword} className="space-y-3">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Senha</label>
          <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Turnstile onToken={setCaptcha} />
        <button type="submit" disabled={busy || captchaMissing} className="btn-primary w-full">Entrar</button>
        <button type="button" onClick={withMagicLink} disabled={busy || captchaMissing} className="btn-secondary w-full">
          Receber link de acesso por e-mail
        </button>
      </form>
      {msg && (
        <p role="status" className={`rounded-xl p-3 text-sm ${msg.type === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
