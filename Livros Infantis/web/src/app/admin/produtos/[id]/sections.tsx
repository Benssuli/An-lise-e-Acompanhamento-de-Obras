"use client";

import { useActionState, useState } from "react";
import { type AdminState, FormStatus } from "@/components/admin/status";
import { publicCatalogUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

type Action = (s: AdminState, fd: FormData) => Promise<AdminState>;

export type VariantValues = {
  format: "digital" | "physical"; sku: string; price_cents: number; compare_at_price_cents: number | null;
  stock_quantity: number | null; weight_grams: number | null; is_active: boolean;
};

const money = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

export function VariantForm({ action: a, format, initial, defaultSku }: { action: Action; format: "digital" | "physical"; initial?: VariantValues; defaultSku: string }) {
  const [state, action, pending] = useActionState(a, null);
  const physical = format === "physical";
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="format" value={format} />
      <div>
        <label className="label">SKU</label>
        <input name="sku" className="input" required defaultValue={initial?.sku ?? defaultSku} />
      </div>
      <div>
        <label className="label">Preço (R$)</label>
        <input name="price" className="input" inputMode="decimal" required defaultValue={money(initial?.price_cents)} placeholder="29,90" />
      </div>
      <div>
        <label className="label">Preço &quot;de&quot; (opcional)</label>
        <input name="compare_at" className="input" inputMode="decimal" defaultValue={money(initial?.compare_at_price_cents)} />
      </div>
      {physical && (
        <>
          <div>
            <label className="label">Estoque</label>
            <input name="stock_quantity" type="number" min={0} className="input" required defaultValue={initial?.stock_quantity ?? 0} />
          </div>
          <div>
            <label className="label">Peso (g)</label>
            <input name="weight_grams" type="number" min={1} className="input" required defaultValue={initial?.weight_grams ?? ""} />
          </div>
        </>
      )}
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" name="is_active" defaultChecked={initial?.is_active ?? true} /> À venda
      </label>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button className="btn-secondary" disabled={pending}>{initial ? "Salvar variante" : "Criar variante"}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

export function CheckboxListForm({
  action: a, name, options, selected, button,
}: { action: Action; name: string; options: { id: string; label: string }[]; selected: string[]; button: string }) {
  const [state, action, pending] = useActionState(a, null);
  return (
    <form action={action} className="space-y-3">
      {options.length === 0 && <p className="text-sm text-gray-500">Nada cadastrado ainda.</p>}
      <div className="grid gap-1 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o.id} defaultChecked={selected.includes(o.id)} /> {o.label}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button className="btn-secondary" disabled={pending}>{button}</button>
        <FormStatus state={state} />
      </div>
    </form>
  );
}

const IMG_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export function ImagesForm({
  productId, cover, previews, save,
}: { productId: string; cover: string | null; previews: string[]; save: (cover: string | null, previews: string[]) => Promise<AdminState> }) {
  const [state, setState] = useState<AdminState>(null);
  const [busy, setBusy] = useState(false);
  const [c, setC] = useState(cover);
  const [p, setP] = useState(previews);

  async function upload(file: File): Promise<string | null> {
    const ext = IMG_TYPES[file.type];
    if (!ext) return (setState({ ok: false, message: "Use PNG, JPG ou WEBP." }), null);
    if (file.size > 5 * 1048576) return (setState({ ok: false, message: "Imagem acima de 5 MB." }), null);
    const path = `${productId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from("public-catalog").upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
    if (error) return (setState({ ok: false, message: "Falha no envio (sessão sem MFA?)." }), null);
    return path;
  }

  async function onFiles(kind: "cover" | "preview", files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setState(null);
    try {
      if (kind === "cover") {
        const path = await upload(files[0]);
        if (path) {
          setC(path);
          setState(await save(path, p));
        }
      } else {
        const next = [...p];
        for (const f of Array.from(files).slice(0, 3 - p.length)) {
          const path = await upload(f);
          if (path) next.push(path);
        }
        setP(next);
        setState(await save(c, next));
      }
    } finally {
      setBusy(false);
    }
  }

  async function removePreview(path: string) {
    const next = p.filter((x) => x !== path);
    setP(next);
    setState(await save(c, next));
    await createClient().storage.from("public-catalog").remove([path]);
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="label">Capa</p>
        {c && <img src={publicCatalogUrl(c) ?? ""} alt="Capa" className="mb-2 h-40 rounded-lg border object-cover" />}
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => onFiles("cover", e.target.files)} />
      </div>
      <div>
        <p className="label">Prévias (até 3) — envie páginas JÁ com marca d&apos;água; elas ficam públicas.</p>
        <div className="mb-2 flex flex-wrap gap-2">
          {p.map((x) => (
            <div key={x} className="relative">
              <img src={publicCatalogUrl(x) ?? ""} alt="Prévia" className="h-28 rounded-lg border object-cover" />
              <button type="button" onClick={() => removePreview(x)} className="absolute right-1 top-1 rounded bg-white/90 px-1 text-xs">remover</button>
            </div>
          ))}
        </div>
        {p.length < 3 && <input type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(e) => onFiles("preview", e.target.files)} />}
      </div>
      {busy && <p className="text-sm text-gray-500">Enviando…</p>}
      <FormStatus state={state} />
    </div>
  );
}

export function PdfForm({
  productId, current, register,
}: { productId: string; current: { version: number; file_size_bytes: number | null; sha256: string | null } | null; register: (path: string) => Promise<AdminState> }) {
  const [state, setState] = useState<AdminState>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.type !== "application/pdf") return setState({ ok: false, message: "Selecione um arquivo PDF." });
    if (file.size > 50 * 1048576) return setState({ ok: false, message: "PDF acima de 50 MB." });
    setBusy(true);
    setState(null);
    try {
      const path = `${productId}/livro-${Date.now()}.pdf`;
      const { error } = await createClient().storage.from("private-books").upload(path, file, { contentType: "application/pdf", upsert: false });
      if (error) return setState({ ok: false, message: "Falha no envio (sessão sem MFA?)." });
      setState(await register(path));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {current ? (
        <p className="text-sm">
          Arquivo atual: versão {current.version}
          {current.file_size_bytes ? ` · ${(current.file_size_bytes / 1048576).toFixed(1)} MB` : ""}
          {current.sha256 ? <span className="block break-all text-xs text-gray-500">SHA-256 {current.sha256}</span> : null}
        </p>
      ) : (
        <p className="text-sm text-gray-500">Nenhum PDF enviado.</p>
      )}
      <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
      <p className="text-xs text-gray-500">O arquivo vai para o armazenamento privado. Cada compra recebe uma cópia com o nome/e-mail do comprador carimbado.</p>
      {busy && <p className="text-sm text-gray-500">Enviando e verificando…</p>}
      <FormStatus state={state} />
    </div>
  );
}
