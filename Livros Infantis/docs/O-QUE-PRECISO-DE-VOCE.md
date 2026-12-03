# O que preciso de você para colocar a loja no ar

## 1. Chaves (nunca cole no chat; use o painel ou o `.env.local`)
- **Supabase — chave secreta** (`sb_secret_...`): Painel → Project Settings → API Keys. Vai em `SUPABASE_SECRET_KEY` (só no servidor).
- **Mercado Pago — Access Token de produção** (`MERCADOPAGO_ACCESS_TOKEN`) e **assinatura secreta do webhook** (`MERCADOPAGO_WEBHOOK_SECRET`). Em Suas integrações → Webhooks, cadastre a URL `https://SEU-DOMINIO/api/webhooks/mercadopago` com o evento **Pagamentos**.

## 2. Supabase Auth (painel → Authentication)
- **URL Configuration:** Site URL = seu domínio; Redirect URLs = `https://SEU-DOMINIO/auth/callback` e `https://SEU-DOMINIO/auth/confirm` (e `http://localhost:3000/...` para testes).
- **Providers → Google:** Client ID e Secret do Google Cloud (se quiser login com Google).
- **SMTP próprio** (Resend, SES, etc.): o SMTP padrão tem limite baixo de envios.
- **Templates de e-mail:** trocar o link para `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (confirmação) e `type=magiclink` (link mágico).
- **Bot protection:** ativar Cloudflare Turnstile e informar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (opcional, recomendado).
- **MFA:** deixar TOTP habilitado. Senha mínima de 10 caracteres e "leaked password protection" ligados.

## 3. Edge Function `generate-download-link` (painel → Edge Functions → Secrets)
- `ALLOWED_ORIGINS` = `https://SEU-DOMINIO`
- `IP_HASH_SALT` = um texto aleatório longo

## 4. Primeiro administrador
Crie sua conta no site, depois rode no SQL Editor o comando do README ("Primeiro admin") e cadastre o MFA em **Minha conta → Segurança**.

## 5. Identificação da empresa e textos legais
- Preencha `NEXT_PUBLIC_COMPANY_NAME`, `..._CNPJ`, `..._ADDRESS`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_DPO_NAME`, `NEXT_PUBLIC_DPO_EMAIL`.
- Revisão por advogado de `/termos` e `/privacidade` (pontos marcados com `[...]`: reembolso de PDF já baixado, uso de IA, lista de operadores).
- Ao mudar os textos, atualize `web/src/lib/legal.ts`: todos aceitarão de novo.

## 6. Decisões de negócio
- **Hospedagem e domínio** (ex.: Vercel ou Netlify + domínio `.com.br`).
- **Frete:** hoje é valor fixo (`SHIPPING_FLAT_CENTS`, padrão R$ 15,00). Integração com Correios/Melhor Envio fica para depois.
- **Nota fiscal (NF-e/NFS-e):** escolher o emissor (ex.: contador, Bling, eNotas).
- Conteúdo: cadastrar categorias, produtos, PDFs e prévias com marca d'água pelo `/admin`.
