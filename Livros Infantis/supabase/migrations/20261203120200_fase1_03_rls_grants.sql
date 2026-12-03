-- =============================================================================
-- Fase 1 · 03 — Row Level Security (100% das tabelas) e privilégios mínimos
--   Defesa em profundidade: além das políticas RLS, os GRANTs padrão do Supabase
--   (ALL para anon/authenticated) são revogados e reconcedidos por tabela/coluna.
--   Escritas de pagamento, biblioteca, downloads e auditoria NÃO têm grant para
--   clientes: só acontecem via service_role ou funções SECURITY DEFINER.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) RLS ligada em todas as tabelas
-- -----------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.user_roles         enable row level security;
alter table public.consent_records    enable row level security;
alter table public.categories         enable row level security;
alter table public.products           enable row level security;
alter table public.product_categories enable row level security;
alter table public.product_variants   enable row level security;
alter table public.product_files      enable row level security;
alter table public.bundle_items       enable row level security;
alter table public.coupons            enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.coupon_redemptions enable row level security;
alter table public.user_library       enable row level security;
alter table public.download_events    enable row level security;
alter table public.webhook_events     enable row level security;
alter table public.audit_logs         enable row level security;
alter table public.lgpd_requests      enable row level security;

-- -----------------------------------------------------------------------------
-- 2) Privilégios: zera os padrões e concede o mínimo
-- -----------------------------------------------------------------------------
revoke all on table
  public.profiles, public.user_roles, public.consent_records, public.categories,
  public.products, public.product_categories, public.product_variants, public.product_files,
  public.bundle_items, public.coupons, public.orders, public.order_items,
  public.coupon_redemptions, public.user_library, public.download_events,
  public.webhook_events, public.audit_logs, public.lgpd_requests,
  public.admin_sales_daily, public.admin_product_sales
from anon, authenticated;

-- Catálogo: leitura pública (a RLS filtra os inativos)
grant select on public.categories, public.products, public.product_categories,
                public.product_variants, public.bundle_items
  to anon, authenticated;

-- Dados do próprio usuário (a RLS filtra por dono)
grant select on public.profiles, public.user_roles, public.consent_records,
                public.orders, public.order_items, public.user_library, public.lgpd_requests
  to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- nada de papel/consentimento/CPF
grant insert (request_type)     on public.lgpd_requests to authenticated;

-- Admin (também é `authenticated`; a RLS exige private.is_admin())
grant insert, update, delete on public.categories, public.products, public.product_categories,
                                public.product_variants, public.bundle_items,
                                public.product_files, public.coupons
  to authenticated;
grant select on public.product_files, public.coupons, public.coupon_redemptions,
                public.download_events, public.webhook_events, public.audit_logs,
                public.admin_sales_daily, public.admin_product_sales
  to authenticated;
grant update (fulfillment_status, shipping_service, tracking_code, shipped_at, delivered_at, needs_review)
  on public.orders to authenticated;
grant update (status, completed_at, notes) on public.lgpd_requests to authenticated;

-- service_role (servidor): acesso total, exceto adulterar a auditoria
grant all on table
  public.profiles, public.user_roles, public.consent_records, public.categories,
  public.products, public.product_categories, public.product_variants, public.product_files,
  public.bundle_items, public.coupons, public.orders, public.order_items,
  public.coupon_redemptions, public.user_library, public.download_events,
  public.webhook_events, public.lgpd_requests
to service_role;
revoke all on table public.audit_logs from service_role;
grant select, insert on table public.audit_logs to service_role;
grant select on public.admin_sales_daily, public.admin_product_sales to service_role;

-- -----------------------------------------------------------------------------
-- 3) Funções: ninguém executa por padrão; concede caso a caso
-- -----------------------------------------------------------------------------
revoke all on function
  private.set_updated_at(), private.is_admin(), private.handle_new_user(),
  private.enforce_product_kind(), private.prevent_mutation(), private.audit_row_change(),
  private.order_digital_entitlements(uuid),
  public.fulfill_paid_order(uuid, public.payment_provider, text, integer, text),
  public.revoke_order_access(uuid, public.order_status, text),
  public.register_download(uuid, uuid, text, text),
  public.accept_legal_terms(text, text, boolean, text),
  public.export_my_data(),
  public.anonymize_user_data(uuid)
from public, anon, authenticated;

grant usage   on schema private to authenticated, service_role;
grant execute on function private.is_admin() to authenticated, service_role;

grant execute on function public.accept_legal_terms(text, text, boolean, text) to authenticated;
grant execute on function public.export_my_data() to authenticated;

grant execute on function
  public.fulfill_paid_order(uuid, public.payment_provider, text, integer, text),
  public.revoke_order_access(uuid, public.order_status, text),
  public.register_download(uuid, uuid, text, text),
  public.anonymize_user_data(uuid)
to service_role;

-- -----------------------------------------------------------------------------
-- 4) Políticas
--    Padrão: `(select auth.uid())` e `(select private.is_admin())` para o Postgres
--    avaliar uma vez por consulta (initPlan). Uma política por ação/papel para
--    evitar políticas permissivas sobrepostas.
-- -----------------------------------------------------------------------------

-- profiles ---------------------------------------------------------------------
create policy "profiles: dono ou admin lê"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy "profiles: dono atualiza"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- user_roles (sem política de escrita: promoção a admin só via SQL/servidor) ---
create policy "user_roles: dono ou admin lê"
  on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- consent_records (escrita só via trigger/função) -------------------------------
create policy "consent_records: dono ou admin lê"
  on public.consent_records for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- categories --------------------------------------------------------------------
create policy "categories: público lê ativas"
  on public.categories for select to anon
  using (is_active);
create policy "categories: autenticado lê ativas; admin lê todas"
  on public.categories for select to authenticated
  using (is_active or (select private.is_admin()));
create policy "categories: admin insere"
  on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy "categories: admin atualiza"
  on public.categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "categories: admin exclui"
  on public.categories for delete to authenticated using ((select private.is_admin()));

-- products ----------------------------------------------------------------------
create policy "products: público lê ativos"
  on public.products for select to anon
  using (is_active);
create policy "products: autenticado lê ativos; admin lê todos"
  on public.products for select to authenticated
  using (is_active or (select private.is_admin()));
create policy "products: admin insere"
  on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "products: admin atualiza"
  on public.products for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "products: admin exclui"
  on public.products for delete to authenticated using ((select private.is_admin()));

-- product_categories ------------------------------------------------------------
create policy "product_categories: público lê de produtos ativos"
  on public.product_categories for select to anon
  using (exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy "product_categories: autenticado lê de ativos; admin lê tudo"
  on public.product_categories for select to authenticated
  using ((select private.is_admin())
         or exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy "product_categories: admin insere"
  on public.product_categories for insert to authenticated with check ((select private.is_admin()));
create policy "product_categories: admin atualiza"
  on public.product_categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "product_categories: admin exclui"
  on public.product_categories for delete to authenticated using ((select private.is_admin()));

-- product_variants --------------------------------------------------------------
create policy "product_variants: público lê ativas de produtos ativos"
  on public.product_variants for select to anon
  using (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active));
create policy "product_variants: autenticado lê ativas; admin lê todas"
  on public.product_variants for select to authenticated
  using ((select private.is_admin())
         or (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active)));
create policy "product_variants: admin insere"
  on public.product_variants for insert to authenticated with check ((select private.is_admin()));
create policy "product_variants: admin atualiza"
  on public.product_variants for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "product_variants: admin exclui"
  on public.product_variants for delete to authenticated using ((select private.is_admin()));

-- bundle_items ------------------------------------------------------------------
create policy "bundle_items: público lê de combos ativos"
  on public.bundle_items for select to anon
  using (exists (select 1 from public.products p where p.id = bundle_product_id and p.is_active));
create policy "bundle_items: autenticado lê de ativos; admin lê tudo"
  on public.bundle_items for select to authenticated
  using ((select private.is_admin())
         or exists (select 1 from public.products p where p.id = bundle_product_id and p.is_active));
create policy "bundle_items: admin insere"
  on public.bundle_items for insert to authenticated with check ((select private.is_admin()));
create policy "bundle_items: admin atualiza"
  on public.bundle_items for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "bundle_items: admin exclui"
  on public.bundle_items for delete to authenticated using ((select private.is_admin()));

-- product_files (somente admin) -------------------------------------------------
create policy "product_files: admin lê"
  on public.product_files for select to authenticated using ((select private.is_admin()));
create policy "product_files: admin insere"
  on public.product_files for insert to authenticated with check ((select private.is_admin()));
create policy "product_files: admin atualiza"
  on public.product_files for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "product_files: admin exclui"
  on public.product_files for delete to authenticated using ((select private.is_admin()));

-- coupons (somente admin; validação de cupom no checkout é feita no servidor) ---
create policy "coupons: admin lê"
  on public.coupons for select to authenticated using ((select private.is_admin()));
create policy "coupons: admin insere"
  on public.coupons for insert to authenticated with check ((select private.is_admin()));
create policy "coupons: admin atualiza"
  on public.coupons for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "coupons: admin exclui"
  on public.coupons for delete to authenticated using ((select private.is_admin()));

create policy "coupon_redemptions: admin lê"
  on public.coupon_redemptions for select to authenticated using ((select private.is_admin()));

-- orders / order_items ------------------------------------------------------------
-- Cliente: só lê os próprios. Criação e status de pagamento: só servidor (service_role).
create policy "orders: dono ou admin lê"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "orders: admin atualiza entrega"     -- colunas limitadas pelo GRANT acima
  on public.orders for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "order_items: dono do pedido ou admin lê"
  on public.order_items for select to authenticated
  using ((select private.is_admin())
         or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

-- user_library --------------------------------------------------------------------
create policy "user_library: dono ou admin lê"
  on public.user_library for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- download_events / webhook_events / audit_logs (somente leitura admin) ----------
create policy "download_events: admin lê"
  on public.download_events for select to authenticated using ((select private.is_admin()));
create policy "webhook_events: admin lê"
  on public.webhook_events for select to authenticated using ((select private.is_admin()));
create policy "audit_logs: admin lê"
  on public.audit_logs for select to authenticated using ((select private.is_admin()));

-- lgpd_requests -------------------------------------------------------------------
create policy "lgpd_requests: dono ou admin lê"
  on public.lgpd_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "lgpd_requests: dono abre solicitação"
  on public.lgpd_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');
create policy "lgpd_requests: admin atualiza"
  on public.lgpd_requests for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
