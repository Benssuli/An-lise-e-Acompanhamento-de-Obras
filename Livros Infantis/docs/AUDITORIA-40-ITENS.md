# Auditoria de segurança e conformidade — 40 itens

Checklist enviado pelo dono do projeto (03/12/2026). Auditoria agendada para **segunda-feira, 07/12/2026, 15:00 (Brasília)**.
Para cada item, a auditoria registra **Situação** (✅ cumpre · ⚠️ parcial · ❌ não cumpre · 👤 depende do dono/fora do código), a **evidência** (arquivo:linha, migração, consulta ou advisor) e a **ação** necessária.

Referências legais: LGPD (Lei 13.709/2018), Código de Defesa do Consumidor (Lei 8.078/1990) e Decreto 7.962/2013 (comércio eletrônico), Marco Civil da Internet (Lei 12.965/2014), políticas internas de segurança.

## Segurança técnica

| # | Item | Onde verificar | Situação |
|---|------|----------------|----------|
| 1 | Autenticação segura | `web/src/app/entrar`, `cadastro`, `auth/*`, `lib/auth.ts` (getClaims), Auth do Supabase (confirmação de e-mail, senha mínima, CAPTCHA) | |
| 2 | Controle de acesso | Migração 03 (RLS + GRANTs por coluna), `private.is_admin()` com aal2, `proxy.ts`, `requireAdmin` | |
| 3 | Criptografia de dados | TLS em trânsito; repouso no Supabase (AES-256); colunas `*_encrypted`; buckets privados | |
| 4 | HTTPS/TLS | HSTS em `next.config.ts`, `upgrade-insecure-requests` na CSP, hospedagem | |
| 5 | Hashing de senhas | Supabase Auth (bcrypt); a aplicação nunca guarda senha | |
| 6 | SQL Injection | Só PostgREST/RPC parametrizados; funções com `search_path=''`; nenhum SQL concatenado | |
| 7 | XSS/CSRF | CSP com nonce + strict-dynamic; React escapa; Server Actions checam origem; checagem de Origin no checkout; cookies SameSite | |
| 8 | Rate limiting | `register_download` (10/h); Auth do Supabase; checkout/webhook (avaliar limite na hospedagem/WAF) | |
| 9 | Proteção de APIs | Webhook com HMAC + consulta ao gateway; Edge Function valida JWT; idempotência | |
| 10 | Auditoria de dependências | `npm audit`, versões fixadas, Dependabot | |

## Privacidade (LGPD)

| # | Item | Onde verificar | Situação |
|---|------|----------------|----------|
| 11 | Política de privacidade | `/privacidade` (minuta; revisão jurídica) | |
| 12 | Bases legais | Tabela da seção 2 da política | |
| 13 | Minimização de dados | Esquema (`profiles`, `orders`), IP só com hash, Modo Colorir sem coleta | |
| 14 | Finalidades documentadas | Política, seção 2 | |
| 15 | Gestão de consentimento | `consent_records`, `accept_legal_terms`, versão em `lib/legal.ts`, `/consentimento`, opt-in de marketing | |
| 16 | Política de cookies | Política, seção 6 (só essenciais; sem banner por não haver rastreamento) | |
| 17 | Direitos dos titulares | `/conta`: exportar, corrigir, excluir; `lgpd_requests`; contato do Encarregado | |
| 18 | Exclusão de dados | `anonymize_user_data` + `auth.admin.deleteUser` + remoção das cópias carimbadas | |
| 19 | Retenção de dados | pg_cron (migração 06) + prazos da política; prazo fiscal de 5 anos | |
| 20 | Contratos com operadores | DPAs de Supabase, Mercado Pago, hospedagem, e-mail, transportadora | |

## Consumidor e transparência

| # | Item | Onde verificar | Situação |
|---|------|----------------|----------|
| 21 | Termos de uso | `/termos` (minuta), aceite versionado | |
| 22 | Transparência de preços | Página do produto, carrinho, "Revisar total" (subtotal, desconto, frete, total) | |
| 23 | Cobranças transparentes | Total calculado no servidor = valor cobrado; checagem de valor no webhook (`amount_mismatch`) | |
| 24 | Cancelamento de assinaturas | Não há assinatura/recorrência (confirmar) | |
| 25 | Política de reembolso | Termos, seção 7 (arrependimento de 7 dias); revogação automática no estorno | |
| 26 | Identificação do fornecedor | Rodapé + Termos (`lib/company.ts`; variáveis `NEXT_PUBLIC_COMPANY_*`) | |
| 27 | Publicidade transparente | Preço "de/por" só com `compare_at_price_cents` > preço; cupons com regras | |
| 28 | Depoimentos autênticos | Não há depoimentos no site (confirmar) | |
| 29 | Licenças de uso | Termos, seção 5; marca d'água por comprador | |
| 30 | Transparência sobre IA | Termos, seção 9 (preencher) | |

## Operação e governança

| # | Item | Onde verificar | Situação |
|---|------|----------------|----------|
| 31 | Backups automatizados | Plano do Supabase (backups diários/PITR) | |
| 32 | Logs seguros | `audit_logs` imutável; sem PII em logs; IP com hash | |
| 33 | Monitoramento de ameaças | Advisors do Supabase, logs de Auth/Edge, alertas da hospedagem | |
| 34 | Resposta a incidentes | Plano documentado (criar) | |
| 35 | Notificação de incidentes | Prazo da ANPD (Resolução 15/2024: 3 dias úteis) + aviso aos titulares | |
| 36 | Testes de segurança | `supabase/tests` (RLS), testes E2E, pentest | |
| 37 | Revisão de código | Fluxo de PR + revisão | |
| 38 | Privilégios administrativos | Admin só com MFA (aal2); papel só via SQL; chave secreta só no servidor | |
| 39 | Gestão de vulnerabilidades | Advisors, `npm audit`, atualização das chaves legadas | |
| 40 | Auditoria de conformidade | Este documento + reauditoria periódica | |
