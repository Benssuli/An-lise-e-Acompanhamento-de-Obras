# Orientação v2 — Loja de livrinhos de colorir (Next.js + Supabase)

Esta é a versão revisada do Master Prompt original. A seção 1 lista o que estava
**errado, ambíguo ou faltando** e como foi resolvido. A seção 2 traz o prompt
corrigido, pronto para uso. A Fase 1 já está implementada e testada em
`supabase/migrations/` (ver `README.md`).

---

## 1. Correções e lacunas da orientação original

### 1.1 Erros que abririam falhas de segurança

| # | Original | Problema | Correção aplicada |
|---|----------|----------|-------------------|
| 1 | `products.storage_file_path` com `SELECT` público | Qualquer visitante leria o caminho do PDF privado. Isso facilita ataques e vaza a estrutura do bucket. | O caminho fica em `product_files`, que só o admin lê. |
| 2 | `role` "em `app_metadata` **ou** tabela protegida" | Ambíguo. Com `role` em `profiles` e `UPDATE` liberado para o dono, o cliente se promove a admin. | Tabela `user_roles` sem nenhuma política de escrita. `profiles` só permite `UPDATE` nas colunas `full_name` e `phone` (GRANT por coluna). |
| 3 | `is_admin()` só checa o papel | Uma senha de admin vazada dá controle total da loja. | `private.is_admin()` exige papel admin **e** sessão com MFA (`aal2`). |
| 4 | Preço não mencionado no checkout | O cliente poderia mandar o próprio preço. | O preço vem sempre do banco, com snapshot em `order_items`. O webhook confere valor e moeda com `orders.total_cents` e, se divergirem, devolve `amount_mismatch` e manda o pedido para revisão. |
| 5 | Idempotência só por `payment_intent_id` | Um evento reenviado ou fora de ordem ainda pode ser processado duas vezes. | `webhook_events UNIQUE(provider, event_id)`, mais `fulfill_paid_order()` atômica e idempotente com `SELECT … FOR UPDATE`. |
| 6 | Sem fluxo de estorno/chargeback | Quem estornasse continuaria baixando o PDF. | `revoke_order_access()` revoga o acesso. Se outro pedido pago também dá direito ao livro, o acesso é mantido. |
| 7 | Rate limit "máx. 10/h" sem mecanismo | Contar em paralelo permite estourar o limite com requisições simultâneas (race condition). | `register_download()` usa advisory lock por usuário, contagem e registro na mesma transação, e audita também as negativas. |
| 8 | `audit_logs` "imutável" sem mecanismo | Nada impedia `UPDATE`/`DELETE`. | Triggers bloqueiam `UPDATE`/`DELETE`/`TRUNCATE` para qualquer papel, inclusive superusuário. O `service_role` só tem `SELECT`/`INSERT`. |
| 9 | Funções `SECURITY DEFINER` sem `search_path` | Abre espaço para sequestro de `search_path`. | Todas usam `set search_path = ''` e nomes qualificados. Os helpers ficam no schema `private`, fora da Data API. |
| 10 | GRANTs padrão do Supabase mantidos | `anon` e `authenticated` recebem `ALL` em toda tabela nova, e um erro de política vira vazamento. | Os grants são revogados e reconcedidos por tabela e coluna (defesa em profundidade, além da RLS). |
| 11 | Edge Function "valida o JWT" com as chaves novas | Com chaves `sb_publishable_`/`sb_secret_`, o `verify_jwt` da plataforma não funciona (ele só entende as chaves legadas). | `verify_jwt = false` no `config.toml` e validação do JWT **no código** (`auth.getClaims()`/`getUser()` ou `@supabase/server`). A chave secreta vem de `SUPABASE_SECRET_KEYS` (JSON). |
| 12 | Signed URL de 60 s como "anti-pirataria" | O PDF baixado pode ser redistribuído sem limite. A URL curta só impede que o link seja compartilhado. | Acrescentado: **marca d'água personalizada** no PDF (nome ou e-mail mascarado + nº do pedido), gerada no servidor Node (Fase 3). Também `download: true` na Signed URL e nenhum cache de PDF no Service Worker. |
| 13 | PWA sem regra de cache | O Service Worker poderia guardar PDFs e respostas autenticadas no aparelho. | Regra: nunca cachear `/functions/v1/*`, Signed URLs, `/api/*` nem páginas autenticadas. Só assets estáticos e catálogo público. |

### 1.2 Lacunas de produto e modelagem

- **Digital e físico do mesmo livrinho:** o modelo original tinha `product_type` único. Agora são `product_variants`, cada uma com SKU, preço, estoque, peso e medidas para o frete.
- **Status misturados:** `shipped` estava dentro do status de pagamento. Agora `orders.status` guarda o pagamento e `orders.fulfillment_status` guarda a entrega.
- **Faltavam** estoque, cupons (`coupons`, `coupon_redemptions`), combos (`bundle_items`, que expandem em vários livros na biblioteca), categorias e filtros (tema, dificuldade, faixa etária com `age_min`/`age_max`), número amigável do pedido, código de rastreio e busca em português (`tsvector` + GIN).
- **Venda sem estoque:** o pagamento é confirmado e o pedido vai para `needs_review`. O estoque nunca fica negativo.
- **Pix pago duas vezes:** a função devolve `duplicate_payment` e o pedido vai para revisão e estorno manual.
- **Integridade:** FK composta `order_items → product_variants(id, product_id, format)`, quantidade 1 para digital, `total = subtotal − desconto + frete`, e combos só aceitam componentes `single`.

### 1.3 Lacunas de LGPD e consumidor

- **Crianças (LGPD art. 14):** o público final é infantil. A conta é sempre do responsável. O "Modo Colorir" não coleta dados da criança: sem login infantil, sem upload, sem analytics de terceiros, e o desenho fica só no aparelho.
- **Prova de consentimento:** `consent_records` é append-only, com versão dos termos. O login com Google chega sem consentimento, então o app precisa chamar `accept_legal_terms()` antes de liberar a conta.
- **Portabilidade:** `export_my_data()` roda como `SECURITY INVOKER`, então a RLS garante que só saem os dados do titular.
- **Exclusão:** `anonymize_user_data()` roda e em seguida `auth.admin.deleteUser()`. Os pedidos ficam (obrigação fiscal), sem nome, e-mail ou endereço completo, mas com o CPF/CNPJ cifrado. Defina o prazo de retenção com a contabilidade (referência usual: 5 anos).
- **CPF/CNPJ:** é cifrado na aplicação (AES-256-GCM, chave só no servidor), com `tax_id_last4` para exibição. Colete só se for exigido para nota fiscal ou pelo gateway.
- **Ainda faltando, fora do código:** Política de Privacidade com o contato do Encarregado (art. 41), banner de cookies se houver cookies não essenciais, política de arrependimento e reembolso (CDC art. 49) explícita para produto digital, e **emissão de nota fiscal** (NFS-e ou NF-e) por um emissor integrado. Valide esses pontos com assessoria jurídica e contábil.
- **Retenção:** apagar o `payload` de `webhook_events` após 90 dias e `download_events` após 12 meses (pg_cron, Fase 3).

### 1.4 Lacunas operacionais

- **Projeto Supabase:** a conta tem só o projeto `avanco-fisico-demo` (painéis de obras, **pausado**). A loja precisa de um projeto próprio (região `sa-east-1`). Nunca reaproveite esse.
- **Chaves legadas** (`anon`/`service_role`) valem só até o fim de 2026. Use apenas `sb_publishable_…` e `sb_secret_…`.
- **Auth em produção:** SMTP próprio (o SMTP padrão do Supabase tem limite baixo e não serve para produção), CAPTCHA (Turnstile ou hCaptcha) no cadastro e login, lista de URLs de redirecionamento restrita ao domínio, MFA TOTP obrigatório para admins e proteção contra senhas vazadas quando o plano permitir.
- **Frete** (Correios ou Melhor Envio) e **expiração de pedidos `pending`** (pg_cron cancela após 24 h) ainda não estavam previstos.
- **Next.js 16** renomeou `middleware.ts` para `proxy.ts`. Para proteger rotas, use `supabase.auth.getClaims()` (valida a assinatura), nunca `getSession()`.
- **Testes:** cada migração precisa passar no harness local antes de ser aplicada (`supabase/tests/run_local.sh`).

---

## 2. Master Prompt v2 (copie e cole no Claude)

### Passo 0 — conexão MCP com escopo e somente leitura para inspeção

```bash
# Projeto NOVO e exclusivo da loja (não use o projeto de painéis de obras)
claude mcp add --scope project --transport http supabase \
  "https://mcp.supabase.com/mcp?project_ref=SEU_PROJECT_REF&read_only=true"
```

Remova `read_only=true` só no momento de aplicar migrações já aprovadas e volte a ligá-lo depois.
Mantenha a confirmação manual para `apply_migration`, `execute_sql` e `deploy_edge_function`.
O MCP da Supabase é ferramenta de **desenvolvimento**: a própria documentação pede para não conectá-lo a um projeto com dados reais de produção. Em produção, aplique as migrações versionadas pelo CLI (`supabase db push`) ou por CI.

```markdown
# CONTEXTO E PAPEL
Você é Arquiteto de Software Sênior e Engenheiro de Segurança Full-Stack. Projete e
implemente uma loja (site e-commerce + PWA) de livrinhos de colorir DIGITAIS (PDF) e
FÍSICOS com Next.js (App Router, TypeScript, Tailwind) e Supabase (via MCP).
Regras invioláveis:
- Antes de qualquer migração, Edge Function ou SQL que altere dados: inspecione
  (list_tables, list_migrations, get_advisors) e peça minha aprovação explícita.
- Toda migração passa no harness local (supabase/tests/run_local.sh) antes de ser aplicada.
- Depois de aplicar, rode get_advisors (security e performance) e corrija os alertas.
- Use somente as chaves novas: sb_publishable_ (browser) e sb_secret_ (servidor).

# 1. PRODUTO
1. Vitrine SEO: produto com 2–3 prévias JÁ com marca d'água, faixa etária
   (age_min/age_max), tema, dificuldade, páginas, papel (A4/Carta) e variantes
   Digital (PDF imediato) e/ou Físico (impresso, com estoque e frete). Filtros por
   categoria, idade, dificuldade e combos. Busca full-text em português. Metadados,
   sitemap e JSON-LD Product.
2. Minha Biblioteca (PWA): acesso vitalício enquanto não houver estorno, histórico,
   rastreio, Modo Colorir em canvas local (sem coleta de dados da criança).
3. /admin (exige MFA): produtos, variantes, preços, estoque, cupons, combos, upload de
   capas (público) e PDFs (privado), pedidos com envio e rastreio, métricas, auditoria e
   pedidos em revisão (needs_review).

# 2. DADOS (implementado na Fase 1 — ver supabase/migrations)
profiles, user_roles, consent_records, categories, products, product_categories,
product_variants, product_files (privado), bundle_items, coupons, coupon_redemptions,
orders (status de pagamento + fulfillment_status), order_items (snapshot de preço),
user_library, download_events, webhook_events, audit_logs (append-only), lgpd_requests.
Funções: private.is_admin() (papel + aal2), fulfill_paid_order(),
revoke_order_access(), register_download(), accept_legal_terms(), export_my_data(),
anonymize_user_data(). Views admin_sales_daily/admin_product_sales (security_invoker).

# 3. SEGURANÇA
A. RLS em 100% das tabelas + GRANTs mínimos por coluna. Pagamento, biblioteca e
   auditoria só são escritos via service_role/SECURITY DEFINER (search_path='').
B. Storage: public-catalog (público, sem listagem) e private-books (sem política para
   cliente). Download: Edge Function `generate-download-link` com verify_jwt=false,
   valida o JWT no código, chama register_download() (posse + 10/h + auditoria) e gera
   Signed URL de 60 s com download=true. Marca d'água personalizada no PDF (Fase 3).
C. Checkout server-side: o cliente manda só variant_id + quantidade + cupom; o servidor
   calcula preço, desconto e frete pelo banco, cria orders/order_items com
   idempotency_key e abre a sessão no gateway (Stripe Checkout ou Mercado Pago Pix/Cartão).
   Webhook /api/webhooks/payments (runtime nodejs):
   - Stripe: corpo cru (await req.text()) + stripe.webhooks.constructEvent.
   - Mercado Pago: x-signature (ts, v1) + x-request-id, HMAC-SHA256 do manifesto
     `id:{data.id};request-id:{x-request-id};ts:{ts};` com o segredo do webhook,
     comparação em tempo constante e tolerância de tempo; depois CONSULTE o pagamento na
     API do MP (nunca confie no corpo da notificação).
   - Registrar em webhook_events (UNIQUE provider+event_id) → fulfill_paid_order() /
     revoke_order_access(). Responder 2xx só depois de persistir.
   Zod em toda Route Handler/Server Action. Rate limit nas rotas de auth/checkout.
D. Headers: CSP com nonce (permitir só o domínio do Supabase, Stripe e Mercado Pago),
   frame-ancestors 'none' + X-Frame-Options DENY, HSTS (max-age=63072000;
   includeSubDomains; preload), Referrer-Policy strict-origin-when-cross-origin,
   X-Content-Type-Options nosniff, Permissions-Policy restritiva.
E. LGPD: consentimento versionado no cadastro e no 1º login OAuth; exportar JSON;
   excluir conta = anonymize_user_data() + auth.admin.deleteUser(); dados de crianças
   não coletados; retenção com pg_cron; Encarregado na política de privacidade.

# 4. FASES (aguarde minha validação entre elas)
1. Banco e Storage — FEITA (aguardando aprovação para aplicar no projeto novo).
2. Auth e base de segurança: @supabase/ssr, E-mail/Senha + Google + Magic Link, CAPTCHA,
   SMTP próprio, MFA TOTP para admin, proxy.ts protegendo /minha-biblioteca e /admin
   (getClaims), tela de consentimento obrigatória, headers de segurança.
3. Edge Function de download + marca d'água personalizada, checkout, webhooks
   idempotentes, frete, pg_cron (expirar pending, purgar payloads), e-mails transacionais.
4. Frontend e PWA: vitrine, produto, carrinho, biblioteca, Modo Colorir, admin.
   Service Worker sem cache de PDFs/rotas autenticadas.
```
