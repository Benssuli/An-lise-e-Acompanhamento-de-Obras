"use client";

import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Turnstile, captchaEnabled } from "@/components/turnstile";
import { SITE_URL } from "@/lib/env";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";
import { createClient } from "@/lib/supabase/client";

const schema = z.object({
  fullName: z.string().trim().min(2, "Informe seu nome").max(120),
  email: z.email("E-mail inválido").max(254),
  password: z
    .string()
    .min(10, "A senha precisa de pelo menos 10 caracteres")
    .max(72, "Senha longa demais")
    .regex(/[A-Za-z]/, "Use letras e números")
    .regex(/[0-9]/, "Use letras e números"),
  consent: z.literal(true, { error: "É preciso aceitar os Termos e a Política de Privacidade" }),
});

export function SignupForm({ next }: { next: string }) {
  const [form, setForm] = useState({ fullName: "", email: "", password: "", consent: false });
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ ...form, email: form.email.trim() });
    if (!parsed.success) {
      setMsg({ type: "err", text: parsed.error.issues[0]?.message ?? "Dados inválidos" });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
        captchaToken: captcha ?? undefined,
        // Lido pelo trigger private.handle_new_user → profiles + consent_records
        data: {
          full_name: parsed.data.fullName,
          lgpd_consent: true,
          terms_version: TERMS_VERSION,
          privacy_version: PRIVACY_VERSION,
        },
      },
    });
    setBusy(false);
    if (error && error.status === 429) {
      setMsg({ type: "err", text: "Muitas tentativas. Aguarde alguns minutos." });
      return;
    }
    if (error && error.code === "weak_password") {
      setMsg({ type: "err", text: "Senha fraca ou já exposta em vazamentos. Escolha outra." });
      return;
    }
    // Resposta neutra (não revela se o e-mail já tem conta)
    setMsg({ type: "ok", text: "Pronto! Enviamos um e-mail de confirmação. Abra o link para ativar sua conta." });
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <div>
        <label className="label" htmlFor="fullName">Seu nome</label>
        <input id="fullName" autoComplete="name" className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input id="password" type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <p className="mt-1 text-xs text-gray-500">Mínimo de 10 caracteres, com letras e números.</p>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
        <span>
          Li e aceito os <Link href="/termos" target="_blank" className="text-brand underline">Termos de Uso</Link> e a{" "}
          <Link href="/privacidade" target="_blank" className="text-brand underline">Política de Privacidade</Link>.
        </span>
      </label>
      <Turnstile onToken={setCaptcha} />
      <button type="submit" disabled={busy || !form.consent || (captchaEnabled && !captcha)} className="btn-primary w-full">
        Criar conta
      </button>
      {msg && (
        <p role="status" className={`rounded-xl p-3 text-sm ${msg.type === "ok" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
