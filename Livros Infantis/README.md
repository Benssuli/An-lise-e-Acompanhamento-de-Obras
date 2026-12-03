# Loja de livrinhos de colorir — Next.js + Supabase

Projeto **separado** dos painéis de obras deste repositório.

- `docs/ORIENTACAO-v2.md`: orientação revisada, com tudo o que foi corrigido ou acrescentado ao Master Prompt original.
- `supabase/migrations/`: **Fase 1** (banco, RLS e Storage), em 5 migrações. Os nomes dos arquivos usam as mesmas versões registradas no Supabase.
- `supabase/tests/`: stub do Supabase e testes de RLS e de regras de negócio num Postgres local.

## Status

| Fase | Situação |
|------|----------|
| 1. Banco e Storage | **Aplicada** no projeto `livros-infantis` em 03/12/2026. Security Advisor sem alertas. |
| 2. Auth e segurança base | Não iniciada |
| 3. Edge Function, checkout e webhooks | Não iniciada |
| 4. Frontend e PWA | Não iniciada |

## Rodar os testes da Fase 1

```bash
./supabase/tests/run_local.sh   # requer PostgreSQL 15+ (binários locais)
```

O script sobe um Postgres descartável, aplica o stub e as migrações e roda mais de 100 verificações:
anônimo, cliente, admin sem MFA, admin com MFA, service_role, webhook idempotente, rate limit,
estorno, auditoria imutável, LGPD e storage.

## Projeto Supabase

- Nome: `livros-infantis` · ref `jddgwlwfccmikivqgsrl` · região `sa-east-1` (São Paulo) · Postgres 17
- Exclusivo da loja. O projeto `avanco-fisico-demo` continua sendo só dos painéis de obras.

## Próximas migrações

Toda migração nova entra nesta pasta, passa no `run_local.sh` e só então é aplicada (`supabase db push` ou `apply_migration` via MCP). Depois, rode os advisors de segurança e performance.

## Primeiro admin

Promova o primeiro admin no SQL Editor (o papel não é editável pela API):

   ```sql
   insert into public.user_roles (user_id, role)
   values ('<UUID do usuário em auth.users>', 'admin')
   on conflict (user_id) do update set role = 'admin';
   ```

   O admin também precisa cadastrar **MFA (TOTP)** e entrar com ele (sessão `aal2`). Sem isso,
   `private.is_admin()` retorna `false`.

## Contrato para as próximas fases

| Função | Quem chama | Retorno |
|--------|-----------|---------|
| `fulfill_paid_order(order_id, provider, payment_id, amount_cents, currency)` | Webhook (chave secreta), depois de validar a assinatura e consultar o pagamento no gateway | `fulfilled`, `already_fulfilled`, `amount_mismatch`, `duplicate_payment`, `payment_id_conflict` ou `invalid_state` |
| `revoke_order_access(order_id, 'refunded' \| 'chargeback' \| 'cancelled', reason)` | Webhook ou admin no servidor | Quantidade de acessos revogados |
| `register_download(user_id, product_id, ip_hash, user_agent)` | Edge Function `generate-download-link`, depois de validar o JWT | `(status, storage_path)`: `ok` → gerar Signed URL de 60 s; `not_entitled` → 403; `rate_limited` → 429; `file_missing` → 404 |
| `accept_legal_terms(terms_v, privacy_v, marketing, source)` | Usuário logado (tela de consentimento) | — |
| `export_my_data()` | Usuário logado | JSON com os dados do titular |
| `anonymize_user_data(user_id)` | Servidor, antes de `auth.admin.deleteUser()` | — |
