"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MESSAGES: Record<string, string> = {
  not_entitled: "Este livro não está mais na sua biblioteca.",
  rate_limited: "Limite de 10 downloads por hora atingido. Tente mais tarde.",
  file_missing: "Arquivo em atualização. Tente novamente em instantes.",
};

export function DownloadButton({ productId }: { productId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    const { data, error: fnError } = await createClient().functions.invoke<{ url?: string; error?: string }>(
      "generate-download-link",
      { body: { productId } },
    );
    setBusy(false);
    if (fnError || !data?.url) {
      let code: string | undefined = data?.error;
      const ctx = (fnError as { context?: Response } | null)?.context;
      if (!code && ctx && typeof ctx.json === "function") code = (await ctx.json().catch(() => ({})))?.error;
      setError(MESSAGES[code ?? ""] ?? "Não foi possível gerar o download.");
      return;
    }
    // Link assinado de 60 s, com Content-Disposition: attachment
    window.location.assign(data.url);
  }

  return (
    <div>
      <button className="btn-primary w-full" onClick={download} disabled={busy}>{busy ? "Gerando…" : "Baixar PDF"}</button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
