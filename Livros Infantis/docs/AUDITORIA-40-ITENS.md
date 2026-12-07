# Auditoria de segurança e conformidade — 40 itens

**Executada em 07/12/2026 (segunda), 15:00 Brasília**, no commit base `c9b89a1` + correções desta auditoria.
Legenda: ✅ cumpre (com evidência) · ⚠️ parcial · ❌ não cumpre · 👤 depende do dono (chaves, painel, advogado, contrato, plano pago).

Referências: LGPD (Lei 13.709/2018), CDC (Lei 8.078/1990) e Decreto 7.962/2013, Marco Civil da Internet (Lei 12.965/2014), Resolução CD/ANPD 15/2024.

## Placar

| ✅ | ⚠️ | ❌ | 👤 |
|----|----|----|----|
| 24 | 6 | 1 | 9 |

## Verificações executadas

| Verificação | Resultado |
|-------------|-----------|
| `supabase/tests/run_local.sh` | Fase 1 e Fase 4: **todos passaram** |
| `npm audit` (prod e dev) | **0 vulnerabilidades** |
| `npm run lint` | 0 erros, 2 avisos (`<img>` no admin) |
| `npm run build` | OK (32 rotas) |
| Security Advisor (Supabase) | **0 alertas** |
| Performance Advisor | 25 avisos INFO "índice não usado" (esperado: banco ainda sem tráfego; reavaliar após 30 dias em produção) |
| Consulta ao banco | 18/18 tabelas com RLS; `anon` sem INSERT/UPDATE/DELETE; 0 funções SECURITY DEFINER sem `search_path`; as 4 DEFINER em `public` só executáveis por `service_role`; `anon` não executa nenhuma função |
| pg_cron | 2 jobs ativos, **8 execuções com sucesso** (04 a 07/12) |
| Projeto | `ACTIVE_HEALTHY`, Postgres 17, **plano Free**; 0 usuários, 0 admins, 0 produtos |

## Correções feitas nesta auditoria

1. **Recuperação e troca de senha** (não existiam): `/recuperar-senha` (resposta genérica, CAPTCHA) e `/conta/senha`; regra de senha única em `web/src/lib/password.ts`.
2. **CSRF no logout:** `/auth/sair` agora exige `Origin` do próprio site (testado: sem Origin → 403, origem externa → 403, mesmo site → 303).
3. **Limite no checkout:** máx. 10 pedidos/hora por usuário, contado no banco (`web/src/app/api/checkout/route.ts:185`).
4. **Dependabot** (`.github/dependabot.yml`) e **CI** (`.github/workflows/livros-infantis-ci.yml`: testes do banco, `npm audit`, lint, build) — o CI roda no próximo PR; ainda não foi executado no GitHub.
5. **Plano de resposta a incidentes:** `docs/RESPOSTA-A-INCIDENTES.md`.

## Segurança técnica

| # | Item | Situação | Evidência | Ação |
|---|------|----------|-----------|------|
| 1 | Autenticação segura | 👤 | `getClaims()` (nunca `getSession`) em `web/src/lib/auth.ts:16`; `safeNext` contra open redirect (`auth.ts:7`); mensagens genéricas no login; recuperação de senha **corrigida hoje** | No painel Auth: confirmação de e-mail ligada, senha mínima 10, *leaked password protection*, Turnstile, SMTP próprio, templates `/auth/confirm` |
| 2 | Controle de acesso | ✅ | RLS em 18/18 tabelas (`migrations/…03_rls_grants.sql:12`); `private.is_admin()` exige papel + `aal2` (`…02_funcoes_triggers.sql:29`); `proxy.ts:68`; `requireAdmin` (`auth.ts:44`); testes RLS passando | — |
| 3 | Criptografia de dados | ✅ | TLS em trânsito; disco do Supabase criptografado (AES-256); PDFs em bucket privado, só URL assinada de 60 s; CPF **não é coletado** | Se passar a coletar CPF (NF-e), criptografar com Supabase Vault antes de gravar `*_encrypted` |
| 4 | HTTPS/TLS | 👤 | HSTS 2 anos + preload (`web/next.config.ts:13`), `upgrade-insecure-requests` na CSP | Depende da hospedagem/domínio (certificado) |
| 5 | Hashing de senhas | ✅ | Senhas só no Supabase Auth (bcrypt); a aplicação não armazena senha | — |
| 6 | SQL Injection | ✅ | Só PostgREST/RPC parametrizados; nenhum SQL concatenado no app; 0 funções DEFINER sem `search_path` (consulta) | — |
| 7 | XSS/CSRF | ✅ | CSP com nonce + `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'` (`proxy.ts:17`); Server Actions com checagem de origem nativa; Origin no checkout (`checkout/route.ts:52`) e no logout (**corrigido hoje**) | Obs.: cookies de sessão do `@supabase/ssr` não são `HttpOnly` por design — a CSP é a mitigação |
| 8 | Rate limiting | ⚠️ | Downloads 10/h no banco (`…02_funcoes_triggers.sql:446`); checkout 10/h (**novo**); Auth com limites do Supabase | Ativar Turnstile; colocar WAF/limite por IP na hospedagem para `/api/*` |
| 9 | Proteção de APIs | ✅ | Webhook: HMAC-SHA256 com `timingSafeEqual` + consulta do pagamento à API (`webhooks/mercadopago/route.ts:54`) + idempotência `webhook_events` (`route.ts:35`); Edge Function valida JWT (`generate-download-link/index.ts:74`) e CORS por lista | Definir `ALLOWED_ORIGINS` na Edge Function |
| 10 | Auditoria de dependências | ✅ | `npm audit`: 0; Dependabot semanal (**novo**); `npm audit` no CI (**novo**) | — |

## Privacidade (LGPD)

| # | Item | Situação | Evidência | Ação |
|---|------|----------|-----------|------|
| 11 | Política de privacidade | 👤 | `/privacidade` publicada como minuta, com controlador, DPO, operadores, direitos | Revisão jurídica; preencher empresa/DPO (hoje "[a preencher]") |
| 12 | Bases legais | ✅ | Tabela dado → finalidade → base → retenção (`privacidade/page.tsx:33`) | Validar com advogado junto do item 11 |
| 13 | Minimização de dados | ✅ | Só nome/e-mail/telefone opcional; IP só com hash e sal (`generate-download-link/index.ts:78`); Modo Colorir sem coleta; sem CPF | — |
| 14 | Finalidades documentadas | ✅ | Mesma tabela da política | — |
| 15 | Gestão de consentimento | ✅ | `consent_records` append-only e versionado (`…01_tipos_tabelas.sql:68`); novo aceite quando a versão muda (`auth.ts:29`); marketing opt-in, padrão `false` | — |
| 16 | Política de cookies | ✅ | Seção 6 da política (`privacidade/page.tsx:61`); só cookies essenciais; CSP impede scripts de rastreamento de terceiros | Se adicionar analytics/pixel: banner de consentimento antes |
| 17 | Direitos dos titulares | ✅ | Exportar (`api/conta/exportar/route.ts:5`), corrigir perfil, excluir conta, `lgpd_requests` com prazo de 15 dias no painel admin | Publicar e-mail do DPO (item 11) |
| 18 | Exclusão de dados | ✅ | `anonymize_user_data` (`…02_funcoes_triggers.sql:551`) + remoção das cópias carimbadas (`conta/actions.ts:79`) + `auth.admin.deleteUser` (`actions.ts:89`); coberto pelos testes | — |
| 19 | Retenção de dados | ✅ | pg_cron: pedidos pendentes 48 h, payload de webhook 90 dias, downloads 12 meses — 8 execuções com sucesso | — |
| 20 | Contratos com operadores | 👤 | — | Aceitar/arquivar DPAs: Supabase, Mercado Pago, hospedagem, e-mail, transportadora |

## Consumidor e transparência

| # | Item | Situação | Evidência | Ação |
|---|------|----------|-----------|------|
| 21 | Termos de uso | 👤 | `/termos` (minuta) com aceite versionado | Revisão jurídica e preenchimento |
| 22 | Transparência de preços | ✅ | "Revisar total" com subtotal, desconto, frete e total antes de pagar (`carrinho/cart-view.tsx:177`) | — |
| 23 | Cobranças transparentes | ✅ | Preço sempre do banco (`checkout/route.ts:93`); valor pago conferido no webhook (`amount_mismatch`, `…02_funcoes_triggers.sql:231`) | — |
| 24 | Cancelamento de assinaturas | ✅ | Não há assinatura/recorrência (busca no código: nenhuma) e os Termos afirmam isso | Se criar assinatura: cancelamento online fácil |
| 25 | Política de reembolso | 👤 | Termos seção 7 (`termos/page.tsx:50`): 7 dias (CDC art. 49); revogação automática do PDF no estorno | Advogado definir regra do PDF já baixado (placeholder no texto) |
| 26 | Identificação do fornecedor | 👤 | Rodapé + Termos já leem nome/CNPJ/endereço/contato (`layout.tsx:62`) | Preencher `NEXT_PUBLIC_COMPANY_*` (Decreto 7.962/2013) |
| 27 | Publicidade transparente | ✅ | Preço "de" só se maior que o atual (check no banco); hoje a loja não exibe "de/por"; cupons com regras visíveis | — |
| 28 | Depoimentos autênticos | ✅ | Não há depoimentos no site | Se incluir: só de compras reais, com autorização |
| 29 | Licenças de uso | ✅ | Termos seção 5 (`termos/page.tsx:36`) + PDF carimbado por comprador (`lib/watermark.ts:21`) | — |
| 30 | Transparência sobre IA | 👤 | Seção 9 dos Termos é placeholder (`termos/page.tsx:60`) | Informar se ilustrações usam IA (Termos + página do produto) |

## Operação e governança

| # | Item | Situação | Evidência | Ação |
|---|------|----------|-----------|------|
| 31 | Backups automatizados | ❌ | Organização no **plano Free** — sem backups diários restauráveis | **Antes de vender:** migrar para Pro (backups diários; PITR opcional). O Free também pausa o projeto após inatividade |
| 32 | Logs seguros | ⚠️ | `audit_logs` imutável até para service_role (`…02_funcoes_triggers.sql:152`); nenhum log com PII no app; IP com hash | **Marco Civil art. 15:** guardar registros de acesso (IP, data/hora) por 6 meses. Retenção de logs do Supabase Free é curta e a política promete 6 meses → definir onde guardar (log da hospedagem com 6 meses ou tabela própria) |
| 33 | Monitoramento de ameaças | 👤 | Advisors limpos | Ligar alertas da hospedagem, e-mail de alerta do Supabase, monitor de erros (ex.: Sentry) e revisar advisors mensalmente |
| 34 | Resposta a incidentes | ⚠️ | Plano criado hoje (`docs/RESPOSTA-A-INCIDENTES.md`) | Nomear responsáveis e contatos; fazer 1 simulação |
| 35 | Notificação de incidentes | ⚠️ | Procedimento ANPD 3 dias úteis + titulares no plano | Depende do DPO nomeado e do modelo de comunicado |
| 36 | Testes de segurança | ⚠️ | ~100 verificações de RLS/regras de negócio; smoke test de rotas e cabeçalhos | Testes E2E de login/checkout/download em ambiente de homologação; pentest antes do lançamento |
| 37 | Revisão de código | ⚠️ | CI criado hoje (ainda não executado no GitHub) | Proteger a branch `main` exigindo PR + CI verde |
| 38 | Privilégios administrativos | ✅ | Admin só com MFA (banco + proxy + layout); papel só via SQL; chave secreta só no servidor (`supabase/admin.ts:1` `server-only`; 0 variáveis `NEXT_PUBLIC_*SECRET*`) | Criar o 1º admin com MFA; manter no máximo 2 admins |
| 39 | Gestão de vulnerabilidades | ✅ | Advisor 0 alertas; `npm audit` 0; Dependabot | Desativar as chaves legadas (anon/service_role JWT) no painel, já que o app usa as novas |
| 40 | Auditoria de conformidade | ✅ | Este documento | Repetir a cada 3 meses e após mudanças grandes |
