-- Testes da Fase 1 (RLS, grants, funções de negócio, auditoria, storage).
-- Rode com: ./supabase/tests/run_local.sh   (Postgres local + stub do Supabase)
\set ON_ERROR_STOP 1
\set QUIET 1

-- Atalhos de sessão
\set as_anon  'reset role; select set_config(''request.jwt.claims'', '''', false); set role anon;'
\set as_c1    'reset role; select set_config(''request.jwt.claims'', ''{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","aal":"aal1"}'', false); set role authenticated;'
\set as_c2    'reset role; select set_config(''request.jwt.claims'', ''{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated","aal":"aal1"}'', false); set role authenticated;'
\set as_admin_aal1 'reset role; select set_config(''request.jwt.claims'', ''{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal1"}'', false); set role authenticated;'
\set as_admin 'reset role; select set_config(''request.jwt.claims'', ''{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal2"}'', false); set role authenticated;'
\set as_service 'reset role; select set_config(''request.jwt.claims'', ''{"role":"service_role"}'', false); set role service_role;'
\set as_super 'reset role; select set_config(''request.jwt.claims'', '''', false);'

\echo '== Seed (superusuário) =='
:as_super
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@exemplo.test', '{"full_name":"Admin","lgpd_consent":true,"terms_version":"2026-12-01","privacy_version":"2026-12-01"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'c1@exemplo.test',    '{"full_name":"Cliente Um","lgpd_consent":true,"terms_version":"2026-12-01","privacy_version":"2026-12-01"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@exemplo.test',    '{"name":"Cliente Dois (Google)"}');

do $$ begin
  assert (select count(*) from public.profiles) = 3, 'trigger deve criar 3 perfis';
  assert (select lgpd_consent_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'C1 com consentimento';
  assert (select lgpd_consent_at is null and full_name = 'Cliente Dois (Google)' from public.profiles where id = '00000000-0000-0000-0000-0000000000c2'), 'C2 (OAuth) sem consentimento';
  assert (select count(*) from public.consent_records where user_id = '00000000-0000-0000-0000-0000000000c1') = 2, 'C1: 2 consentimentos';
end $$;

insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'admin');

insert into public.categories (id, slug, name) values ('c0000000-0000-0000-0000-000000000001', 'animais', 'Animais');
insert into public.products (id, slug, title, kind, age_min, age_max, difficulty, page_count, is_active, description) values
  ('11111111-1111-1111-1111-111111111111', 'bichinhos-da-fazenda', 'Bichinhos da Fazenda', 'single', 3, 6, 'facil', 24, true, 'Vaca, porco e galinha para colorir'),
  ('22222222-2222-2222-2222-222222222222', 'fundo-do-mar',         'Fundo do Mar',         'single', 4, 8, 'medio', 30, true, null),
  ('33333333-3333-3333-3333-333333333333', 'rascunho',             'Rascunho',             'single', 4, 8, 'medio', 10, false, null),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'combo-animais',        'Combo Animais',        'bundle', 3, 8, null,    54, true, null);
insert into public.product_categories values ('11111111-1111-1111-1111-111111111111', 'c0000000-0000-0000-0000-000000000001');
insert into public.product_variants (id, product_id, format, sku, price_cents, stock_quantity, weight_grams) values
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'digital',  'FAZ-PDF', 1990, null, null),
  ('a1000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'physical', 'FAZ-IMP', 4990, 2,    300),
  ('a1000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'digital',  'MAR-PDF', 1990, null, null),
  ('a1000000-0000-0000-0000-000000000004', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'digital',  'CMB-PDF', 2990, null, null),
  ('a1000000-0000-0000-0000-000000000005', '33333333-3333-3333-3333-333333333333', 'digital',  'RAS-PDF', 990,  null, null);
insert into public.bundle_items values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222');
insert into public.product_files (product_id, storage_path) values
  ('11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111/fazenda-v1.pdf'),
  ('22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222/mar-v1.pdf');
insert into public.coupons (id, code, type, value) values ('cc000000-0000-0000-0000-000000000001', 'BEMVINDO10', 'percent', 10);

\echo '== Integridade de catálogo =='
select tests.expect_error($$insert into public.product_files (product_id, storage_path) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/x.pdf')$$, '23514');
select tests.expect_error($$insert into public.bundle_items values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')$$, '23514');
select tests.expect_error($$insert into public.product_variants (product_id, format, sku, price_cents, stock_quantity) values ('22222222-2222-2222-2222-222222222222', 'physical', 'X-1', 100, 5)$$, '23514');  -- físico sem peso
select tests.expect_error($$insert into public.product_files (product_id, storage_path) values ('33333333-3333-3333-3333-333333333333', '../../etc/passwd')$$, '23514');
do $$ begin
  assert (select count(*) from public.products where search_vector @@ to_tsquery('portuguese', 'galinha')) = 1, 'busca full-text em português';
end $$;

\echo '== anon =='
:as_anon
do $$ begin
  assert (select count(*) from public.products) = 3, 'anon vê só os 3 produtos ativos';
  assert (select count(*) from public.product_variants) = 4, 'anon não vê variante de produto inativo';
  assert (select count(*) from public.bundle_items) = 2, 'anon vê itens do combo ativo';
end $$;
select tests.expect_error('select * from public.product_files', '42501');
select tests.expect_error('select * from public.orders', '42501');
select tests.expect_error('select * from public.profiles', '42501');
select tests.expect_error('select * from public.coupons', '42501');
select tests.expect_error('select * from public.audit_logs', '42501');
select tests.expect_error($$insert into public.products (slug, title) values ('x', 'x')$$, '42501');
select tests.expect_error($$select * from public.register_download('00000000-0000-0000-0000-0000000000c1', '11111111-1111-1111-1111-111111111111')$$, '42501');
select tests.expect_error('select private.is_admin()', '42501');
select tests.expect_error('select public.export_my_data()', '42501');
select tests.expect_error($$select public.accept_legal_terms('v1', 'v1')$$, '42501');
select tests.expect_error($$select private.accept_legal_terms('v1', 'v1', false, 'account_settings')$$, '42501');
do $$ begin
  assert (select count(*) from storage.objects) = 0, 'anon não lista storage';
end $$;

\echo '== cliente C1 =='
:as_c1
do $$ begin
  assert (select count(*) from public.products) = 3, 'C1 vê só ativos';
  assert (select count(*) from public.profiles) = 1, 'C1 vê só o próprio perfil';
  assert (select count(*) from public.product_files) = 0, 'C1 não vê caminhos de arquivo';
  assert (select count(*) from public.coupons) = 0, 'C1 não enumera cupons';
  assert (select count(*) from public.user_roles) = 0, 'C1 não tem papel';
  assert not (select private.is_admin()), 'C1 não é admin';
end $$;
update public.profiles set full_name = 'Cliente Um Atualizado', phone = '+5511999998888' where id = '00000000-0000-0000-0000-0000000000c1';
do $$ declare n int; begin
  update public.profiles set full_name = 'hack' where id = '00000000-0000-0000-0000-0000000000c2';
  get diagnostics n = row_count;
  assert n = 0, 'C1 não altera perfil alheio';
end $$;
select tests.expect_error($$update public.profiles set lgpd_consent_at = null where id = '00000000-0000-0000-0000-0000000000c1'$$, '42501');
select tests.expect_error($$update public.profiles set tax_id_encrypted = 'x' where id = '00000000-0000-0000-0000-0000000000c1'$$, '42501');
select tests.expect_error($$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c1', 'admin')$$, '42501');
select tests.expect_error($$insert into public.orders (subtotal_cents, total_cents, payment_provider, idempotency_key) values (0, 0, 'stripe', gen_random_uuid())$$, '42501');
select tests.expect_error($$insert into public.user_library (user_id, product_id) values ('00000000-0000-0000-0000-0000000000c1', '11111111-1111-1111-1111-111111111111')$$, '42501');
do $$ declare n int; begin
  update public.product_variants set price_cents = 1 where sku = 'FAZ-PDF';
  get diagnostics n = row_count;
  assert n = 0, 'cliente não altera preço (RLS filtra a linha)';
end $$;
select tests.expect_error($$insert into public.products (slug, title) values ('x', 'x')$$, '42501');
select tests.expect_error($$select public.fulfill_paid_order(gen_random_uuid(), 'stripe', 'pi_x', 1, 'BRL')$$, '42501');
select tests.expect_error($$select public.anonymize_user_data('00000000-0000-0000-0000-0000000000c2')$$, '42501');
select tests.expect_error($$insert into storage.objects (bucket_id, name) values ('private-books', 'roubo.pdf')$$, '42501');
insert into public.lgpd_requests (request_type) values ('export');
select tests.expect_error($$insert into public.lgpd_requests (request_type) values ('export')$$, '23505');
select tests.expect_error($$insert into public.lgpd_requests (request_type, user_id) values ('delete', '00000000-0000-0000-0000-0000000000c2')$$, '42501');
do $$ begin
  assert (public.export_my_data() -> 'profile' ->> 'id') = '00000000-0000-0000-0000-0000000000c1', 'export_my_data devolve o próprio perfil';
  assert jsonb_array_length(public.export_my_data() -> 'lgpd_requests') = 1, 'export inclui solicitações';
  assert not (public.export_my_data() -> 'profile' ? 'tax_id_encrypted'), 'export não inclui CPF cifrado';
end $$;

\echo '== cliente C2 (OAuth) aceita termos =='
:as_c2
select public.accept_legal_terms('2026-12-01', '2026-12-01', true, 'oauth_first_login');
select tests.expect_error($$select public.accept_legal_terms('v1; drop table x', '2026-12-01')$$, '22023');
select tests.expect_error($$select public.accept_legal_terms('2026-12-01', '2026-12-01', false, 'signup')$$, '22023');
do $$ begin
  assert (select lgpd_consent_at is not null and marketing_opt_in from public.profiles), 'C2 consentiu';
  assert (select count(*) from public.consent_records) = 3, 'C2: 3 registros de consentimento';
end $$;

\echo '== admin sem MFA (aal1) =='
:as_admin_aal1
do $$ begin
  assert not (select private.is_admin()), 'admin sem aal2 não é admin';
  assert (select count(*) from public.products) = 3, 'admin aal1 não vê rascunhos';
end $$;
select tests.expect_error($$insert into public.products (slug, title) values ('sem-mfa', 'x')$$, '42501');

\echo '== admin com MFA (aal2) =='
:as_admin
do $$ begin
  assert (select private.is_admin()), 'admin aal2';
  assert (select count(*) from public.products) = 4, 'admin vê rascunhos';
  assert (select count(*) from public.product_files) = 2, 'admin vê arquivos';
  assert (select count(*) from public.profiles) = 3, 'admin vê perfis';
end $$;
insert into public.products (slug, title) values ('novo-livrinho', 'Novo Livrinho');
update public.product_variants set price_cents = 2490 where sku = 'FAZ-PDF';
insert into storage.objects (bucket_id, name) values ('private-books', '11111111-1111-1111-1111-111111111111/fazenda-v2.pdf');
do $$ begin
  assert exists (select 1 from public.audit_logs
                  where action = 'product_variants.update' and actor_type = 'admin'
                    and metadata -> 'changes' -> 'price_cents' ->> 'new' = '2490'), 'alteração de preço auditada';
end $$;
select tests.expect_error('delete from public.audit_logs', '42501');
select tests.expect_error($$insert into public.audit_logs (actor_type, action, entity_type) values ('admin', 'forjado', 'x')$$, '42501');
select tests.expect_error($$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000c1', 'admin')$$, '42501');
select tests.expect_error($$update public.orders set status = 'paid'$$, '42501');
update public.product_variants set price_cents = 1990 where sku = 'FAZ-PDF';

\echo '== service_role: checkout, webhook, biblioteca =='
:as_service
-- Pedido O1 (C1): combo digital + livro físico, cupom 10%: subtotal 2990+4990=7980, desc 798, frete 1500
insert into public.orders (id, user_id, subtotal_cents, discount_cents, shipping_cents, total_cents, coupon_id,
                           payment_provider, provider_checkout_id, idempotency_key, customer_email, customer_name,
                           shipping_address)
values ('d1000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 7980, 798, 1500, 8682,
        'cc000000-0000-0000-0000-000000000001', 'stripe', 'cs_1', gen_random_uuid(), 'c1@exemplo.test', 'Cliente Um',
        '{"street":"Rua A, 1","city":"São Paulo","state":"SP","zip":"01000-000"}');
insert into public.order_items (order_id, product_id, variant_id, format, product_title, sku, quantity, unit_price_cents) values
  ('d1000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'a1000000-0000-0000-0000-000000000004', 'digital',  'Combo Animais',        'CMB-PDF', 1, 2990),
  ('d1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000002', 'physical', 'Bichinhos da Fazenda', 'FAZ-IMP', 1, 4990);

-- Integridade de pedidos
select tests.expect_error($$insert into public.orders (user_id, subtotal_cents, total_cents, payment_provider, idempotency_key) values ('00000000-0000-0000-0000-0000000000c1', 1000, 1, 'stripe', gen_random_uuid())$$, '23514');
select tests.expect_error($$insert into public.order_items (order_id, product_id, variant_id, format, product_title, sku, quantity, unit_price_cents) values ('d1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'a1000000-0000-0000-0000-000000000001', 'digital', 'x', 'x', 1, 1)$$, '23503');
select tests.expect_error($$insert into public.order_items (order_id, product_id, variant_id, format, product_title, sku, quantity, unit_price_cents) values ('d1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'a1000000-0000-0000-0000-000000000003', 'digital', 'x', 'x', 2, 1)$$, '23514');

do $$ declare r text; begin
  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'stripe', 'pi_1', 100, 'BRL');
  assert r = 'amount_mismatch', 'valor divergente: ' || r;
  assert (select needs_review and status = 'pending' from public.orders where id = 'd1000000-0000-0000-0000-000000000001'), 'divergência vai para revisão sem pagar';
  assert (select count(*) from public.user_library) = 0, 'divergência não concede acesso';
end $$;
select tests.expect_error($$select public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'mercadopago', 'mp_1', 8682, 'BRL')$$, '22023');
update public.orders set needs_review = false where id = 'd1000000-0000-0000-0000-000000000001';

do $$ declare r text; begin
  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'stripe', 'pi_1', 8682, 'brl');
  assert r = 'fulfilled', 'pago: ' || r;
  assert (select count(*) from public.user_library where user_id = '00000000-0000-0000-0000-0000000000c1') = 2, 'combo expandido em 2 livros';
  assert (select stock_quantity from public.product_variants where sku = 'FAZ-IMP') = 1, 'estoque baixado';
  assert (select fulfillment_status = 'unfulfilled' and not needs_review from public.orders where id = 'd1000000-0000-0000-0000-000000000001'), 'aguardando envio';
  assert (select redemptions_count from public.coupons where code = 'BEMVINDO10') = 1, 'cupom contabilizado';

  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'stripe', 'pi_1', 8682, 'BRL');
  assert r = 'already_fulfilled', 'reentrega idempotente: ' || r;
  assert (select redemptions_count from public.coupons where code = 'BEMVINDO10') = 1, 'cupom não duplica';
  assert (select stock_quantity from public.product_variants where sku = 'FAZ-IMP') = 1, 'estoque não duplica';

  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'stripe', 'pi_OUTRO', 8682, 'BRL');
  assert r = 'duplicate_payment', 'segundo pagamento: ' || r;
end $$;

-- Pedido O2 (C1): Fazenda digital avulso
insert into public.orders (id, user_id, subtotal_cents, total_cents, payment_provider, idempotency_key)
values ('d1000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', 1990, 1990, 'mercadopago', gen_random_uuid());
insert into public.order_items (order_id, product_id, variant_id, format, product_title, sku, quantity, unit_price_cents)
values ('d1000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000001', 'digital', 'Bichinhos da Fazenda', 'FAZ-PDF', 1, 1990);
do $$ declare r text; begin
  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000002', 'mercadopago', 'pi_1', 1990, 'BRL');
  assert r = 'fulfilled', 'mesmo id em provedores diferentes é permitido: ' || r;
end $$;

-- Pedido O3 (C2): físico com estoque insuficiente (2 unidades, resta 1)
insert into public.orders (id, user_id, subtotal_cents, total_cents, payment_provider, idempotency_key)
values ('d1000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c2', 9980, 9980, 'stripe', gen_random_uuid());
insert into public.order_items (order_id, product_id, variant_id, format, product_title, sku, quantity, unit_price_cents)
values ('d1000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000002', 'physical', 'Bichinhos da Fazenda', 'FAZ-IMP', 2, 4990);
do $$ declare r text; begin
  r := public.fulfill_paid_order('d1000000-0000-0000-0000-000000000003', 'stripe', 'pi_3', 9980, 'BRL');
  assert r = 'fulfilled', 'pago mesmo sem estoque: ' || r;
  assert (select needs_review from public.orders where id = 'd1000000-0000-0000-0000-000000000003'), 'falta de estoque vai para revisão';
  assert (select stock_quantity from public.product_variants where sku = 'FAZ-IMP') = 1, 'estoque nunca fica negativo';
end $$;

\echo '== downloads e rate limit =='
do $$ declare r record; i int; begin
  select * into r from public.register_download('00000000-0000-0000-0000-0000000000c2', '11111111-1111-1111-1111-111111111111');
  assert r.status = 'not_entitled' and r.storage_path is null, 'C2 não comprou o digital';

  for i in 1..10 loop
    select * into r from public.register_download('00000000-0000-0000-0000-0000000000c1', '22222222-2222-2222-2222-222222222222', 'hash', 'UA');
    assert r.status = 'ok' and r.storage_path = '22222222-2222-2222-2222-222222222222/mar-v1.pdf', 'download ok ' || i;
  end loop;
  select * into r from public.register_download('00000000-0000-0000-0000-0000000000c1', '11111111-1111-1111-1111-111111111111');
  assert r.status = 'rate_limited', '11º download na hora é bloqueado: ' || r.status;
  assert (select download_count from public.user_library where user_id = '00000000-0000-0000-0000-0000000000c1' and product_id = '22222222-2222-2222-2222-222222222222') = 10, 'contador';
  assert (select count(*) from public.audit_logs where action like 'download.%') = 12, 'todo download (inclusive negado) auditado';
end $$;

\echo '== estorno: revoga só o que não tem outro pedido pago =='
do $$ declare n int; begin
  n := public.revoke_order_access('d1000000-0000-0000-0000-000000000001', 'refunded', 'pedido do cliente');
  assert n = 1, 'revoga só Fundo do Mar (Fazenda segue pelo pedido O2): ' || n;
  assert (select order_id = 'd1000000-0000-0000-0000-000000000002' and revoked_at is null from public.user_library
           where user_id = '00000000-0000-0000-0000-0000000000c1' and product_id = '11111111-1111-1111-1111-111111111111'), 'Fazenda reapontada para O2';
  assert (select revoked_at is not null from public.user_library
           where user_id = '00000000-0000-0000-0000-0000000000c1' and product_id = '22222222-2222-2222-2222-222222222222'), 'Fundo do Mar revogado';
  assert public.revoke_order_access('d1000000-0000-0000-0000-000000000001', 'refunded') = 0, 'estorno idempotente';
  assert public.fulfill_paid_order('d1000000-0000-0000-0000-000000000001', 'stripe', 'pi_1', 8682, 'BRL') = 'invalid_state', 'pedido estornado não volta a pagar sozinho';
end $$;
do $$ declare r record; begin
  select * into r from public.register_download('00000000-0000-0000-0000-0000000000c2', '22222222-2222-2222-2222-222222222222');
  assert r.status = 'not_entitled', 'sem direito';
end $$;

\echo '== cliente vê o resultado só do que é seu =='
:as_c1
do $$ begin
  assert (select count(*) from public.orders) = 2, 'C1 vê 2 pedidos';
  assert (select count(*) from public.order_items) = 3, 'C1 vê itens dos seus pedidos';
  assert (select count(*) from public.user_library) = 2, 'C1 vê sua biblioteca (inclusive revogado)';
  assert (select count(*) from public.download_events) = 0, 'C1 sem acesso aos eventos (RLS)';
end $$;
select tests.expect_error($$update public.orders set status = 'paid'$$, '42501');

\echo '== admin atualiza envio =='
:as_admin
update public.orders set fulfillment_status = 'shipped', tracking_code = 'BR123456789BR', shipped_at = now()
 where id = 'd1000000-0000-0000-0000-000000000003';
do $$ begin
  assert (select count(*) from public.admin_sales_daily) >= 1, 'métricas';
  assert (select count(*) from public.webhook_events) = 0, 'admin lê webhooks';
end $$;

\echo '== auditoria imutável (até para service_role e superusuário) =='
:as_service
select tests.expect_error('update public.audit_logs set action = $x$x$x$', '42501');
select tests.expect_error('delete from public.audit_logs', '42501');
insert into public.webhook_events (provider, event_id, event_type, payload) values ('stripe', 'evt_1', 'checkout.session.completed', '{}');
select tests.expect_error($$insert into public.webhook_events (provider, event_id, event_type, payload) values ('stripe', 'evt_1', 'checkout.session.completed', '{}')$$, '23505');
select tests.expect_error($$update public.consent_records set granted = false$$, '42501');
:as_super
select tests.expect_error('update public.audit_logs set action = $x$x$x$', '42501');
select tests.expect_error('delete from public.audit_logs', '42501');
select tests.expect_error('truncate public.audit_logs', '42501');
select tests.expect_error($$update public.products set kind = 'bundle' where id = '11111111-1111-1111-1111-111111111111'$$, '23514');

\echo '== LGPD: anonimização + exclusão da conta =='
:as_service
select public.anonymize_user_data('00000000-0000-0000-0000-0000000000c1');
:as_super
delete from auth.users where id = '00000000-0000-0000-0000-0000000000c1';
do $$ begin
  assert not exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'perfil apagado';
  assert not exists (select 1 from public.user_library where user_id = '00000000-0000-0000-0000-0000000000c1'), 'biblioteca apagada';
  assert (select count(*) from public.orders where id in ('d1000000-0000-0000-0000-000000000001','d1000000-0000-0000-0000-000000000002')
            and user_id is null and customer_email is null and customer_name is null and anonymized_at is not null) = 2, 'pedidos mantidos e anonimizados';
  assert (select shipping_address = '{"city":"São Paulo","state":"SP"}'::jsonb from public.orders where id = 'd1000000-0000-0000-0000-000000000001'), 'endereço reduzido a cidade/UF';
  assert exists (select 1 from public.audit_logs where action = 'user.anonymized'), 'auditoria preservada';
end $$;

\echo '== storage =='
do $$ begin
  assert (select public from storage.buckets where id = 'public-catalog'), 'catálogo público';
  assert (select not public from storage.buckets where id = 'private-books'), 'livros privados';
end $$;

\echo 'TODOS OS TESTES DA FASE 1 PASSARAM'
