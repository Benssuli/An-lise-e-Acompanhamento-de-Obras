"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Factor = { id: string; friendly_name?: string; status: string };

export function MfaPanel({ next }: { next: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [factors, setFactors] = useState<Factor[]>([]);
  const [aal, setAal] = useState<{ current: string | null; next: string | null }>({ current: null, next: null });
  const [enroll, setEnroll] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [{ data: f }, { data: level }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);
    setFactors((f?.totp ?? []) as Factor[]);
    setAal({ current: level?.currentLevel ?? null, next: level?.nextLevel ?? null });
  }, [supabase]);

  useEffect(() => {
    // Busca assíncrona: o setState só ocorre depois do await (não é síncrono no efeito)
    let active = true;
    Promise.all([supabase.auth.mfa.listFactors(), supabase.auth.mfa.getAuthenticatorAssuranceLevel()]).then(
      ([{ data: f }, { data: level }]) => {
        if (!active) return;
        setFactors((f?.totp ?? []) as Factor[]);
        setAal({ current: level?.currentLevel ?? null, next: level?.nextLevel ?? null });
      },
    );
    return () => {
      active = false;
    };
  }, [supabase]);

  const verified = factors.filter((f) => f.status === "verified");

  async function startEnroll() {
    setBusy(true);
    setMsg(null);
    // Remove tentativas anteriores não concluídas
    for (const f of factors.filter((f) => f.status !== "verified")) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Autenticador ${Date.now()}` });
    setBusy(false);
    if (error || !data) {
      setMsg("Não foi possível iniciar. Verifique se o MFA (TOTP) está habilitado no projeto.");
      return;
    }
    setEnroll({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify(factorId: string) {
    if (!/^\d{6}$/.test(code)) {
      setMsg("Digite os 6 números do app.");
      return;
    }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    setCode("");
    if (error) {
      setMsg("Código inválido ou expirado.");
      return;
    }
    setEnroll(null);
    await load();
    router.replace(next);
    router.refresh();
  }

  async function remove(factorId: string) {
    if (!confirm("Remover este autenticador?")) return;
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    setMsg(error ? "Para remover, entre primeiro com o código do app (sessão verificada)." : "Autenticador removido.");
    await load();
  }

  const codeInput = (
    <input
      value={code}
      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder="000000"
      className="input max-w-[10rem] text-center tracking-widest"
    />
  );

  return (
    <div className="card space-y-4">
      <p className="text-sm">
        Sessão atual: <strong>{aal.current === "aal2" ? "verificada em duas etapas" : "somente senha/link"}</strong>
      </p>

      {verified.length > 0 && aal.current !== "aal2" && (
        <div className="space-y-2">
          <p className="text-sm">Digite o código do seu app para continuar:</p>
          <div className="flex gap-2">
            {codeInput}
            <button className="btn-primary" disabled={busy} onClick={() => verify(verified[0].id)}>Verificar</button>
          </div>
        </div>
      )}

      {verified.length > 0 && aal.current === "aal2" && (
        <ul className="space-y-2 text-sm">
          {verified.map((f) => (
            <li key={f.id} className="flex items-center justify-between rounded-xl border p-3">
              <span>✅ {f.friendly_name ?? "Autenticador"}</span>
              <button className="text-red-700 underline" onClick={() => remove(f.id)}>Remover</button>
            </li>
          ))}
        </ul>
      )}

      {verified.length === 0 && !enroll && (
        <button className="btn-primary" disabled={busy} onClick={startEnroll}>Ativar verificação em duas etapas</button>
      )}

      {enroll && (
        <div className="space-y-3">
          <p className="text-sm">1. Escaneie o QR code no app autenticador:</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enroll.qr} alt="QR code para o app autenticador" width={180} height={180} className="rounded-xl border bg-white p-2" />
          <p className="break-all text-xs text-gray-500">Ou digite a chave: {enroll.secret}</p>
          <p className="text-sm">2. Digite o código de 6 números:</p>
          <div className="flex gap-2">
            {codeInput}
            <button className="btn-primary" disabled={busy} onClick={() => verify(enroll.id)}>Confirmar</button>
          </div>
        </div>
      )}

      {msg && <p role="status" className="text-sm text-gray-700">{msg}</p>}
    </div>
  );
}
