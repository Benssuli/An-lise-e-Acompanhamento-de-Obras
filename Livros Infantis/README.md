# Loja de livrinhos de colorir — Next.js + Supabase

Projeto **separado** dos painéis de obras deste repositório.

- `docs/ORIENTACAO-v2.md`: orientação revisada, com tudo o que foi corrigido ou acrescentado ao Master Prompt original.
- `supabase/migrations/`: banco, RLS, Storage e rotinas pg_cron (6 migrações). Os nomes dos arquivos usam as mesmas versões registradas no Supabase.
- `supabase/tests/`: stub do Supabase e testes de RLS e de regras de negócio num Postgres local.
- `supabase/functions/generate-download-link/`: Edge Function do download seguro (publicada).
- `web/`: aplicação Next.js 16 (loja, conta, checkout Mercado Pago, admin, Modo Colorir, PWA).
- `docs/POSTGRES.md`: o papel do Postgres em cada etapa e como usar os relatórios.
- `supabase/queries/relatorios.sql`: consultas prontas de vendas, kits, cupons e clientes (só leitura).
- `docs/AUDITORIA-40-ITENS.md`: checklist de segurança e conformidade (auditoria agendada).
- `docs/O-QUE-PRECISO-DE-VOCE.md`: chaves, configurações e decisões pendentes para ir ao ar.

## Status

| Fase | Situação |
|------|----------|
| 1. Banco Postgres 17 (Supabase) e Storage | **Aplicada** no projeto `livros-infantis` em 03/12/2026. Security Advisor sem alertas. |
| 2. Auth e segurança base | **Pronta** no código: senha/link mágico/Google, consentimento versionado, MFA TOTP, CSP com nonce, cabeçalhos de segurança, exportação e exclusão de conta. Falta configurar o Auth no painel (ver `docs/O-QUE-PRECISO-DE-VOCE.md`). |
| 3. Edge Function, checkout e webhooks | **Pronta**: Edge Function publicada; checkout com preço do banco e revisão do total; webhook Mercado Pago com assinatura HMAC, idempotência e cópia do PDF carimbada por comprador. Falta o token e o segredo do Mercado Pago. |
| 4. Frontend e PWA | **Pronta**: catálogo, produto, carrinho, pedido, biblioteca, Modo Colorir offline, admin (produtos, pedidos, cupons, categorias), Termos/Privacidade (minutas), manifest, service worker, sitemap e robots. Migração 06 (pg_cron) aplicada. `npm run build` e lint sem erros. |
| 5. Relatórios no Postgres | **Pronta**: 11 consultas em `supabase/queries/relatorios.sql`, testadas no banco local e no Supabase (ver `docs/POSTGRES.md`). |

## Rodar os testes do banco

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

## Rotinas agendadas (pg_cron, horário de Brasília)

| Job | Quando | O que faz |
|-----|--------|-----------|
| `expire-stale-orders` | 03:15 | Pedidos pendentes há mais de 48 h viram `cancelled` |
| `purge-operational-data` | 03:45 | Esvazia o payload de webhooks com mais de 90 dias e apaga registros de download com mais de 12 meses |

## Limitação conhecida

Ao trocar o PDF de um produto, quem já comprou continua recebendo a cópia carimbada antiga (`stamped/{usuário}/{produto}.pdf`). Para reenviar a versão nova, apague as cópias carimbadas desse produto no Storage; a Edge Function volta a usar o original. A geração automática de nova cópia fica para uma próxima etapa.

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
