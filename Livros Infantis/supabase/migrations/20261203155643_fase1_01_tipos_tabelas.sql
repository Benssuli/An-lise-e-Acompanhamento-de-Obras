-- =============================================================================
-- Fase 1 · 01 — Tipos, tabelas, constraints e índices
-- Loja de livrinhos de colorir (digital + físico)
--
-- Decisões que corrigem a orientação original:
--   * O caminho do PDF privado NÃO fica em `products` (que é legível pelo público):
--     vai para `product_files`, visível apenas para admin.
--   * Digital e físico do mesmo livrinho são VARIANTES (`product_variants`), cada
--     uma com preço, SKU e estoque próprios.
--   * Status de pagamento (`orders.status`) e status de entrega
--     (`orders.fulfillment_status`) são colunas separadas.
--   * O papel (admin) fica em `user_roles`, tabela sem nenhuma política de escrita
--     para clientes; não existe coluna `role` editável em `profiles`.
--   * Idempotência de webhook por evento (`webhook_events`), além do UNIQUE do
--     id de pagamento em `orders`.
-- =============================================================================

-- Schema para funções auxiliares (não exposto pela Data API/PostgREST)
create schema if not exists private;
revoke all on schema private from public;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.app_role            as enum ('customer', 'admin');
create type public.product_kind        as enum ('single', 'bundle');
create type public.product_format      as enum ('digital', 'physical');
create type public.difficulty_level    as enum ('facil', 'medio', 'dificil');
create type public.paper_size          as enum ('A4', 'Letter');
create type public.order_status        as enum ('pending', 'paid', 'failed', 'cancelled', 'refunded', 'chargeback');
create type public.fulfillment_status  as enum ('unfulfilled', 'processing', 'shipped', 'delivered', 'returned');
create type public.payment_provider    as enum ('stripe', 'mercadopago');
create type public.coupon_type         as enum ('percent', 'fixed');
create type public.library_source      as enum ('purchase', 'admin_grant');
create type public.lgpd_request_type   as enum ('export', 'delete');
create type public.lgpd_request_status as enum ('pending', 'processing', 'completed', 'rejected');

-- -----------------------------------------------------------------------------
-- Perfis e papéis
-- -----------------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  full_name        text check (char_length(full_name) <= 120),
  phone            text check (phone ~ '^\+?[0-9]{10,15}$'),
  -- CPF/CNPJ: cifrado na APLICAÇÃO (AES-256-GCM, chave só no servidor). Nunca em claro.
  tax_id_encrypted text check (char_length(tax_id_encrypted) <= 512),
  tax_id_last4     text check (tax_id_last4 ~ '^[0-9]{4}$'),
  lgpd_consent_at  timestamptz,
  terms_version    text check (char_length(terms_version) <= 20),
  privacy_version  text check (char_length(privacy_version) <= 20),
  marketing_opt_in boolean not null default false,
  anonymized_at    timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.profiles is 'Dados do cliente. O papel (admin) NÃO fica aqui: ver user_roles.';

create table public.user_roles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'customer',
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now()
);
comment on table public.user_roles is 'Papéis privilegiados. Só é alterada via SQL/servidor (sem política de escrita).';
create index user_roles_granted_by_idx on public.user_roles (granted_by);

-- Prova de consentimento (LGPD art. 8º §2º): histórico append-only
create table public.consent_records (
  id               bigint generated always as identity primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  document         text not null check (document in ('terms', 'privacy', 'marketing')),
  document_version text not null check (char_length(document_version) between 1 and 20),
  granted          boolean not null,
  source           text not null default 'signup'
                   check (source in ('signup', 'oauth_first_login', 'account_settings')),
  created_at       timestamptz not null default now()
);
create index consent_records_user_id_idx on public.consent_records (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Catálogo
-- -----------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 2000),
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title           text not null check (char_length(title) between 1 and 160),
  description     text check (char_length(description) <= 10000),
  kind            public.product_kind not null default 'single',
  theme           text check (char_length(theme) <= 60),
  age_min         smallint check (age_min between 0 and 18),
  age_max         smallint check (age_max between 0 and 18),
  difficulty      public.difficulty_level,
  page_count      smallint check (page_count > 0),
  paper_size      public.paper_size not null default 'A4',
  cover_path      text check (char_length(cover_path) <= 300),   -- caminho no bucket public-catalog
  preview_paths   text[] not null default '{}'
                  check (cardinality(preview_paths) <= 3),       -- prévias JÁ com marca d'água
  seo_title       text check (char_length(seo_title) <= 70),
  seo_description text check (char_length(seo_description) <= 160),
  is_active       boolean not null default false,                -- nasce como rascunho
  search_vector   tsvector generated always as (
                    to_tsvector('portuguese'::regconfig,
                      coalesce(title, '') || ' ' || coalesce(theme, '') || ' ' || coalesce(description, ''))
                  ) stored,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint products_age_range_chk check (age_min is null or age_max is null or age_min <= age_max)
);
comment on column public.products.preview_paths is 'Caminhos no bucket public-catalog; as imagens devem ser geradas já com marca d''água.';
create index products_active_created_idx on public.products (created_at desc) where is_active;
create index products_search_idx         on public.products using gin (search_vector);
create index products_filters_idx        on public.products (age_min, age_max, difficulty) where is_active;

create table public.product_categories (
  product_id  uuid not null references public.products (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (product_id, category_id)
);
create index product_categories_category_idx on public.product_categories (category_id);

create table public.product_variants (
  id                     uuid primary key default gen_random_uuid(),
  product_id             uuid not null references public.products (id) on delete cascade,
  format                 public.product_format not null,
  sku                    text not null unique check (sku ~ '^[A-Za-z0-9._-]{1,64}$'),
  price_cents            integer not null check (price_cents >= 0),
  compare_at_price_cents integer check (compare_at_price_cents is null or compare_at_price_cents > price_cents),
  currency               text not null default 'BRL' check (currency = 'BRL'),
  stock_quantity         integer check (stock_quantity is null or stock_quantity >= 0),
  weight_grams           integer check (weight_grams > 0),
  length_cm              numeric(6,1) check (length_cm > 0),
  width_cm               numeric(6,1) check (width_cm > 0),
  height_cm              numeric(6,1) check (height_cm > 0),
  is_active              boolean not null default true,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint product_variants_one_per_format unique (product_id, format),
  -- alvo da FK composta de order_items (garante variante x produto x formato coerentes)
  constraint product_variants_id_product_format_key unique (id, product_id, format),
  constraint product_variants_stock_chk check (
    (format = 'digital'  and stock_quantity is null) or
    (format = 'physical' and stock_quantity is not null and weight_grams is not null)
  )
);

-- Arquivo original (privado). Só admin enxerga. Um arquivo por produto 'single'.
create table public.product_files (
  product_id      uuid primary key references public.products (id) on delete restrict,
  storage_path    text not null unique
                  check (storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,120}\.pdf$'),
  file_size_bytes bigint check (file_size_bytes > 0),
  sha256          text check (sha256 ~ '^[0-9a-f]{64}$'),
  version         integer not null default 1 check (version > 0),
  uploaded_by     uuid references auth.users (id) on delete set null,
  updated_at      timestamptz not null default now()
);
comment on table public.product_files is 'Caminho no bucket private-books ({product_id}/{arquivo}.pdf). Nunca exposto ao cliente.';
create index product_files_uploaded_by_idx on public.product_files (uploaded_by);

-- Combos: um produto 'bundle' agrupa produtos 'single'
create table public.bundle_items (
  bundle_product_id    uuid not null references public.products (id) on delete cascade,
  component_product_id uuid not null references public.products (id) on delete restrict,
  primary key (bundle_product_id, component_product_id),
  constraint bundle_items_not_self check (bundle_product_id <> component_product_id)
);
create index bundle_items_component_idx on public.bundle_items (component_product_id);

-- -----------------------------------------------------------------------------
-- Cupons
-- -----------------------------------------------------------------------------
create table public.coupons (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),   -- sempre MAIÚSCULO
  type              public.coupon_type not null,
  value             integer not null check (value > 0),                    -- % ou centavos
  min_order_cents   integer not null default 0 check (min_order_cents >= 0),
  max_redemptions   integer check (max_redemptions > 0),
  redemptions_count integer not null default 0 check (redemptions_count >= 0),
  per_user_limit    integer not null default 1 check (per_user_limit > 0),
  starts_at         timestamptz,
  ends_at           timestamptz,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  constraint coupons_percent_chk check (type <> 'percent' or value <= 100),
  constraint coupons_window_chk  check (starts_at is null or ends_at is null or ends_at > starts_at)
);

-- -----------------------------------------------------------------------------
-- Pedidos
-- -----------------------------------------------------------------------------
create table public.orders (
  id                       uuid primary key default gen_random_uuid(),
  order_number             bigint generated always as identity unique,   -- número amigável p/ cliente
  -- SET NULL: na exclusão da conta o pedido permanece (obrigação fiscal), anonimizado
  user_id                  uuid references auth.users (id) on delete set null,
  status                   public.order_status not null default 'pending',
  fulfillment_status       public.fulfillment_status,   -- NULL quando não há item físico
  currency                 text not null default 'BRL' check (currency = 'BRL'),
  subtotal_cents           integer not null check (subtotal_cents >= 0),
  discount_cents           integer not null default 0 check (discount_cents >= 0),
  shipping_cents           integer not null default 0 check (shipping_cents >= 0),
  total_cents              integer not null check (total_cents >= 0),
  coupon_id                uuid references public.coupons (id) on delete set null,
  payment_provider         public.payment_provider not null,
  provider_checkout_id     text,     -- Stripe Checkout Session id / Mercado Pago preference id
  provider_payment_id      text,     -- Stripe PaymentIntent id / Mercado Pago payment id
  idempotency_key          uuid not null unique,   -- gerado no servidor por tentativa de checkout
  customer_email           text check (char_length(customer_email) <= 254),
  customer_name            text check (char_length(customer_name) <= 120),
  billing_tax_id_encrypted text check (char_length(billing_tax_id_encrypted) <= 512),
  shipping_address         jsonb check (shipping_address is null or jsonb_typeof(shipping_address) = 'object'),
  shipping_service         text check (char_length(shipping_service) <= 60),
  tracking_code            text check (char_length(tracking_code) <= 64),
  needs_review             boolean not null default false,
  paid_at                  timestamptz,
  refunded_at              timestamptz,
  shipped_at               timestamptz,
  delivered_at             timestamptz,
  anonymized_at            timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  constraint orders_total_chk    check (total_cents = subtotal_cents - discount_cents + shipping_cents),
  constraint orders_discount_chk check (discount_cents <= subtotal_cents),
  constraint orders_provider_payment_key  unique (payment_provider, provider_payment_id),
  constraint orders_provider_checkout_key unique (payment_provider, provider_checkout_id)
);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_idx       on public.orders (status, created_at desc);
create index orders_coupon_idx       on public.orders (coupon_id);
create index orders_paid_at_idx      on public.orders (paid_at) where status = 'paid';
create index orders_needs_review_idx on public.orders (created_at) where needs_review;

create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  product_id       uuid not null references public.products (id) on delete restrict,
  variant_id       uuid not null,
  format           public.product_format not null,
  product_title    text not null check (char_length(product_title) <= 160),  -- snapshot
  sku              text not null check (char_length(sku) <= 64),             -- snapshot
  quantity         integer not null check (quantity between 1 and 99),
  unit_price_cents integer not null check (unit_price_cents >= 0),            -- snapshot do preço do BANCO
  total_cents      integer generated always as (quantity * unit_price_cents) stored,
  constraint order_items_variant_fk foreign key (variant_id, product_id, format)
    references public.product_variants (id, product_id, format) on delete restrict,
  constraint order_items_digital_qty_chk check (format = 'physical' or quantity = 1),
  constraint order_items_order_variant_key unique (order_id, variant_id)
);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id, product_id, format);

create table public.coupon_redemptions (
  id         uuid primary key default gen_random_uuid(),
  coupon_id  uuid not null references public.coupons (id) on delete cascade,
  order_id   uuid not null unique references public.orders (id) on delete cascade,
  user_id    uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index coupon_redemptions_coupon_user_idx on public.coupon_redemptions (coupon_id, user_id);
create index coupon_redemptions_user_idx        on public.coupon_redemptions (user_id);

-- -----------------------------------------------------------------------------
-- Biblioteca digital (direito de acesso) e downloads
-- -----------------------------------------------------------------------------
create table public.user_library (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  product_id         uuid not null references public.products (id) on delete restrict,
  order_id           uuid references public.orders (id) on delete set null,
  source             public.library_source not null default 'purchase',
  download_count     integer not null default 0 check (download_count >= 0),
  last_downloaded_at timestamptz,
  granted_at         timestamptz not null default now(),
  revoked_at         timestamptz,     -- estorno / chargeback
  revoked_reason     text check (char_length(revoked_reason) <= 240),
  constraint user_library_user_product_key unique (user_id, product_id)
);
create index user_library_product_idx on public.user_library (product_id);
create index user_library_order_idx   on public.user_library (order_id);

-- Base do rate limit (10 downloads/hora/usuário) — ver register_download()
create table public.download_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  ip_hash    text check (char_length(ip_hash) <= 128),     -- hash com sal; nunca o IP em claro
  user_agent text check (char_length(user_agent) <= 500),
  created_at timestamptz not null default now()
);
create index download_events_user_created_idx on public.download_events (user_id, created_at desc);
create index download_events_product_idx      on public.download_events (product_id);

-- -----------------------------------------------------------------------------
-- Webhooks (idempotência por evento) e auditoria
-- -----------------------------------------------------------------------------
create table public.webhook_events (
  id               bigint generated always as identity primary key,
  provider         public.payment_provider not null,
  event_id         text not null check (char_length(event_id) <= 255),
  event_type       text not null check (char_length(event_type) <= 120),
  payload          jsonb not null,
  received_at      timestamptz not null default now(),
  processed_at     timestamptz,
  processing_error text,
  constraint webhook_events_provider_event_key unique (provider, event_id)
);
create index webhook_events_unprocessed_idx on public.webhook_events (received_at) where processed_at is null;

create table public.audit_logs (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id    uuid,   -- sem FK de propósito: o log sobrevive à exclusão da conta (fica pseudonimizado)
  actor_type  text not null check (actor_type in ('user', 'admin', 'system', 'webhook')),
  action      text not null check (char_length(action) <= 64),
  entity_type text not null check (char_length(entity_type) <= 64),
  entity_id   text check (char_length(entity_id) <= 128),
  metadata    jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object')
);
comment on table public.audit_logs is 'Append-only (UPDATE/DELETE/TRUNCATE bloqueados por trigger). Não gravar dados pessoais em metadata.';
create index audit_logs_occurred_idx on public.audit_logs (occurred_at desc);
create index audit_logs_entity_idx   on public.audit_logs (entity_type, entity_id);
create index audit_logs_actor_idx    on public.audit_logs (actor_id);
create index audit_logs_action_idx   on public.audit_logs (action, occurred_at desc);

-- -----------------------------------------------------------------------------
-- LGPD: solicitações do titular (exportação / exclusão)
-- -----------------------------------------------------------------------------
create table public.lgpd_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid default auth.uid() references auth.users (id) on delete set null,
  request_type public.lgpd_request_type not null,
  status       public.lgpd_request_status not null default 'pending',
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  notes        text check (char_length(notes) <= 1000)
);
create index lgpd_requests_user_idx on public.lgpd_requests (user_id, requested_at desc);
create unique index lgpd_requests_one_open_per_type
  on public.lgpd_requests (user_id, request_type)
  where status in ('pending', 'processing');
