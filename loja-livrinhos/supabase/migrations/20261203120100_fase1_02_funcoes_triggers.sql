-- =============================================================================
-- Fase 1 · 02 — Funções e triggers
--   Toda função SECURITY DEFINER usa `set search_path = ''` e nomes qualificados.
--   Funções de negócio sensíveis (pagamento, download, anonimização) só podem ser
--   executadas pelo `service_role` (Edge Functions / Route Handlers com chave secreta).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at         before update on public.profiles         for each row execute function private.set_updated_at();
create trigger products_set_updated_at         before update on public.products         for each row execute function private.set_updated_at();
create trigger product_variants_set_updated_at before update on public.product_variants for each row execute function private.set_updated_at();
create trigger product_files_set_updated_at    before update on public.product_files    for each row execute function private.set_updated_at();
create trigger orders_set_updated_at           before update on public.orders           for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- is_admin(): papel 'admin' em user_roles E sessão com MFA (aal2).
-- Usada pelas políticas RLS. Fica no schema `private` (fora da Data API).
-- -----------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1
             from public.user_roles ur
            where ur.user_id = (select auth.uid())
              and ur.role = 'admin'
         )
     and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

-- -----------------------------------------------------------------------------
-- Novo usuário → cria perfil (+ registro de consentimento se veio no cadastro)
-- O formulário de cadastro envia em options.data:
--   { full_name, lgpd_consent: true, terms_version: '2026-12-01', privacy_version: '2026-12-01' }
-- Login social (Google) normalmente chega sem consentimento: o app deve exigir
-- accept_legal_terms() antes de liberar a conta (ver Fase 2).
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta    jsonb   := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_terms   text    := left(nullif(btrim(v_meta ->> 'terms_version'), ''), 20);
  v_privacy text    := left(nullif(btrim(v_meta ->> 'privacy_version'), ''), 20);
  v_consent boolean := (v_meta ->> 'lgpd_consent') = 'true' and v_terms is not null and v_privacy is not null;
begin
  insert into public.profiles (id, full_name, lgpd_consent_at, terms_version, privacy_version)
  values (
    new.id,
    left(nullif(btrim(coalesce(v_meta ->> 'full_name', v_meta ->> 'name')), ''), 120),
    case when v_consent then now() end,
    case when v_consent then v_terms end,
    case when v_consent then v_privacy end
  );

  if v_consent then
    insert into public.consent_records (user_id, document, document_version, granted, source)
    values (new.id, 'terms',   v_terms,   true, 'signup'),
           (new.id, 'privacy', v_privacy, true, 'signup');
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Integridade de produtos: arquivos e componentes de combo só em produtos 'single';
-- combo (bundle) só em produto 'bundle'; `kind` não muda depois de vendido.
-- -----------------------------------------------------------------------------
create or replace function private.enforce_product_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'product_files' then
    if (select p.kind from public.products p where p.id = new.product_id) is distinct from 'single' then
      raise exception 'product_files: o produto % não é do tipo single', new.product_id using errcode = '23514';
    end if;

  elsif tg_table_name = 'bundle_items' then
    if (select p.kind from public.products p where p.id = new.bundle_product_id) is distinct from 'bundle' then
      raise exception 'bundle_items: % não é um produto bundle', new.bundle_product_id using errcode = '23514';
    end if;
    if (select p.kind from public.products p where p.id = new.component_product_id) is distinct from 'single' then
      raise exception 'bundle_items: componente % precisa ser single', new.component_product_id using errcode = '23514';
    end if;

  elsif tg_table_name = 'products' and new.kind is distinct from old.kind then
    if exists (select 1 from public.order_items oi where oi.product_id = new.id) then
      raise exception 'products: não é possível mudar o tipo de um produto já vendido' using errcode = '23514';
    end if;
    if new.kind = 'bundle' and (
         exists (select 1 from public.product_files f where f.product_id = new.id)
      or exists (select 1 from public.bundle_items b where b.component_product_id = new.id)) then
      raise exception 'products: produto com arquivo ou que compõe combo não pode virar bundle' using errcode = '23514';
    end if;
    if new.kind = 'single' and exists (select 1 from public.bundle_items b where b.bundle_product_id = new.id) then
      raise exception 'products: remova os itens do combo antes de mudar para single' using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger product_files_enforce_kind before insert or update on public.product_files
  for each row execute function private.enforce_product_kind();
create trigger bundle_items_enforce_kind  before insert or update on public.bundle_items
  for each row execute function private.enforce_product_kind();
create trigger products_enforce_kind      before update of kind on public.products
  for each row execute function private.enforce_product_kind();

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------
-- audit_logs é append-only: bloqueia UPDATE, DELETE e TRUNCATE para QUALQUER papel
create or replace function private.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% é append-only (operação % bloqueada)', tg_table_name, tg_op using errcode = '42501';
end;
$$;

create trigger audit_logs_no_update_delete before update or delete on public.audit_logs
  for each row execute function private.prevent_mutation();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_mutation();
-- consent_records: só bloqueia UPDATE (DELETE em cascata ocorre na exclusão da conta)
create trigger consent_records_no_update before update on public.consent_records
  for each row execute function private.prevent_mutation();

-- Auditoria genérica de alterações administrativas (preço, estoque, ativação,
-- arquivos, cupons, papéis). Em UPDATE grava só as colunas que mudaram.
create or replace function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid  := auth.uid();
  v_old     jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new     jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row     jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('old', v_old -> n.key, 'new', n.value)), '{}'::jsonb)
      into v_changes
      from jsonb_each(v_new) as n
     where n.key not in ('updated_at', 'search_vector', 'description')
       and (v_old -> n.key) is distinct from n.value;
    if v_changes = '{}'::jsonb then
      return null;
    end if;
  else
    v_changes := v_row - 'search_vector' - 'description';
  end if;

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (
    v_uid,
    case when v_uid is null then 'system' else 'admin' end,
    tg_table_name || '.' || lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'product_id', v_row ->> 'user_id'),
    jsonb_build_object('changes', v_changes)
  );
  return null;  -- trigger AFTER: retorno ignorado
end;
$$;

create trigger products_audit         after insert or update or delete on public.products         for each row execute function private.audit_row_change();
create trigger product_variants_audit after insert or update or delete on public.product_variants for each row execute function private.audit_row_change();
create trigger product_files_audit    after insert or update or delete on public.product_files    for each row execute function private.audit_row_change();
create trigger coupons_audit          after insert or update or delete on public.coupons          for each row execute function private.audit_row_change();
create trigger user_roles_audit       after insert or update or delete on public.user_roles       for each row execute function private.audit_row_change();

-- -----------------------------------------------------------------------------
-- Direitos digitais de um pedido (expande combos em seus componentes)
-- -----------------------------------------------------------------------------
create or replace function private.order_digital_entitlements(p_order_id uuid)
returns table (product_id uuid)
language sql
stable
set search_path = ''
as $$
  select distinct
         case when p.kind = 'bundle' then bi.component_product_id else oi.product_id end
    from public.order_items oi
    join public.products p on p.id = oi.product_id
    left join public.bundle_items bi
           on p.kind = 'bundle' and bi.bundle_product_id = oi.product_id
   where oi.order_id = p_order_id
     and oi.format = 'digital'
     and (p.kind = 'single' or bi.component_product_id is not null);
$$;

-- -----------------------------------------------------------------------------
-- fulfill_paid_order(): chamada pelo webhook APÓS validar a assinatura.
-- Atômica e idempotente. Confere valor/moeda contra o banco (nunca confia no
-- cliente), concede a biblioteca, baixa estoque e registra cupom/auditoria.
-- Retorno: 'fulfilled' | 'already_fulfilled' | 'amount_mismatch' |
--          'duplicate_payment' | 'payment_id_conflict' | 'invalid_state'
-- -----------------------------------------------------------------------------
create or replace function public.fulfill_paid_order(
  p_order_id            uuid,
  p_provider            public.payment_provider,
  p_provider_payment_id text,
  p_amount_cents        integer,
  p_currency            text default 'BRL'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order        public.orders%rowtype;
  v_item         record;
  v_rows         integer;
  v_short        boolean := false;
  v_has_physical boolean;
  v_result       text;
begin
  if p_provider_payment_id is null or btrim(p_provider_payment_id) = '' then
    raise exception 'INVALID_PAYMENT_ID' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_order.payment_provider <> p_provider then
    raise exception 'PROVIDER_MISMATCH' using errcode = '22023';
  end if;

  -- Reentrega do mesmo evento/pagamento: nada a fazer
  if v_order.status = 'paid' and v_order.provider_payment_id = p_provider_payment_id then
    return 'already_fulfilled';
  end if;

  v_result := case
    when v_order.status = 'paid'                          then 'duplicate_payment'  -- 2º pagamento (ex.: Pix pago 2x)
    when v_order.status not in ('pending', 'failed')      then 'invalid_state'      -- pago após cancelado/estornado
    when v_order.user_id is null                          then 'invalid_state'
    when p_amount_cents is distinct from v_order.total_cents
      or upper(coalesce(p_currency, '')) <> v_order.currency then 'amount_mismatch'
    when exists (select 1 from public.orders o
                  where o.payment_provider = p_provider
                    and o.provider_payment_id = p_provider_payment_id
                    and o.id <> p_order_id)               then 'payment_id_conflict'
  end;

  if v_result is not null then
    update public.orders set needs_review = true where id = p_order_id;
    insert into public.audit_logs (actor_type, action, entity_type, entity_id, metadata)
    values ('webhook', 'order.' || v_result, 'order', p_order_id::text,
            jsonb_build_object('provider', p_provider, 'provider_payment_id', p_provider_payment_id,
                               'expected_cents', v_order.total_cents, 'received_cents', p_amount_cents,
                               'currency', p_currency, 'status', v_order.status));
    return v_result;
  end if;

  update public.orders
     set status = 'paid', provider_payment_id = p_provider_payment_id, paid_at = now()
   where id = p_order_id;

  -- Biblioteca digital (reconcede se havia sido revogada por estorno anterior)
  insert into public.user_library (user_id, product_id, order_id, source)
  select v_order.user_id, e.product_id, p_order_id, 'purchase'
    from private.order_digital_entitlements(p_order_id) as e
  on conflict (user_id, product_id) do update
     set revoked_at = null, revoked_reason = null, order_id = excluded.order_id, granted_at = now()
   where public.user_library.revoked_at is not null;

  -- Estoque físico (ordem determinística de lock para evitar deadlock)
  for v_item in
    select oi.variant_id, oi.quantity
      from public.order_items oi
     where oi.order_id = p_order_id and oi.format = 'physical'
     order by oi.variant_id
  loop
    update public.product_variants
       set stock_quantity = stock_quantity - v_item.quantity
     where id = v_item.variant_id and stock_quantity >= v_item.quantity;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      v_short := true;   -- vendeu sem estoque: pedido pago, mas vai para revisão
    end if;
  end loop;

  select exists (select 1 from public.order_items oi where oi.order_id = p_order_id and oi.format = 'physical')
    into v_has_physical;

  update public.orders
     set fulfillment_status = case when v_has_physical then 'unfulfilled'::public.fulfillment_status end,
         needs_review       = needs_review or v_short
   where id = p_order_id;

  if v_order.coupon_id is not null then
    insert into public.coupon_redemptions (coupon_id, order_id, user_id)
    values (v_order.coupon_id, p_order_id, v_order.user_id)
    on conflict (order_id) do nothing;
    if found then
      update public.coupons set redemptions_count = redemptions_count + 1 where id = v_order.coupon_id;
    end if;
  end if;

  insert into public.audit_logs (actor_type, action, entity_type, entity_id, metadata)
  values ('webhook', 'order.paid', 'order', p_order_id::text,
          jsonb_build_object('provider', p_provider, 'provider_payment_id', p_provider_payment_id,
                             'amount_cents', p_amount_cents, 'stock_shortage', v_short));
  return 'fulfilled';
end;
$$;

-- -----------------------------------------------------------------------------
-- revoke_order_access(): estorno / chargeback / cancelamento. Idempotente.
-- Se outro pedido pago do mesmo cliente também dá direito ao produto, o acesso é
-- mantido e passa a apontar para esse pedido. Retorna quantos acessos revogou.
-- -----------------------------------------------------------------------------
create or replace function public.revoke_order_access(
  p_order_id uuid,
  p_status   public.order_status,
  p_reason   text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order   public.orders%rowtype;
  v_revoked integer;
begin
  if p_status not in ('refunded', 'chargeback', 'cancelled') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_order.status = p_status then
    return 0;
  end if;

  update public.orders
     set status      = p_status,
         refunded_at = case when p_status in ('refunded', 'chargeback') then now() else refunded_at end
   where id = p_order_id;

  update public.user_library ul
     set order_id = alt.order_id
    from (select distinct on (e.product_id) e.product_id, o.id as order_id
            from public.orders o
           cross join lateral private.order_digital_entitlements(o.id) as e
           where o.user_id = v_order.user_id
             and o.status = 'paid'
             and o.id <> p_order_id
           order by e.product_id, o.paid_at) as alt
   where ul.order_id = p_order_id
     and ul.product_id = alt.product_id
     and ul.revoked_at is null;

  update public.user_library
     set revoked_at = now(),
         revoked_reason = left(p_status::text || coalesce(': ' || p_reason, ''), 240)
   where order_id = p_order_id
     and revoked_at is null;
  get diagnostics v_revoked = row_count;

  insert into public.audit_logs (actor_type, action, entity_type, entity_id, metadata)
  values ('webhook', 'order.' || p_status::text, 'order', p_order_id::text,
          jsonb_build_object('previous_status', v_order.status, 'revoked_items', v_revoked,
                             'reason', left(p_reason, 240)));
  return v_revoked;
end;
$$;

-- -----------------------------------------------------------------------------
-- register_download(): chamada pela Edge Function `generate-download-link`
-- DEPOIS de validar o JWT. Verifica posse, aplica rate limit (10/h) de forma
-- atômica (advisory lock por usuário), conta o download e audita.
-- Retorna (status, storage_path): status ∈ ok | not_entitled | rate_limited | file_missing
-- A Edge Function então gera a Signed URL de 60 s com a chave secreta.
-- -----------------------------------------------------------------------------
create or replace function public.register_download(
  p_user_id    uuid,
  p_product_id uuid,
  p_ip_hash    text default null,
  p_user_agent text default null
)
returns table (status text, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_limit_per_hour constant integer := 10;
  v_path   text;
  v_recent integer;
  v_status text;
begin
  -- serializa downloads simultâneos do mesmo usuário (rate limit sem condição de corrida)
  perform pg_advisory_xact_lock(hashtextextended('download:' || p_user_id::text, 0));

  if not exists (select 1 from public.user_library ul
                  where ul.user_id = p_user_id and ul.product_id = p_product_id and ul.revoked_at is null) then
    v_status := 'not_entitled';
  else
    select count(*) into v_recent
      from public.download_events de
     where de.user_id = p_user_id and de.created_at > now() - interval '1 hour';

    if v_recent >= c_limit_per_hour then
      v_status := 'rate_limited';
    else
      select f.storage_path into v_path from public.product_files f where f.product_id = p_product_id;
      v_status := case when v_path is null then 'file_missing' else 'ok' end;
    end if;
  end if;

  if v_status = 'ok' then
    insert into public.download_events (user_id, product_id, ip_hash, user_agent)
    values (p_user_id, p_product_id, left(p_ip_hash, 128), left(p_user_agent, 500));

    update public.user_library
       set download_count = download_count + 1, last_downloaded_at = now()
     where user_id = p_user_id and product_id = p_product_id;
  end if;

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (p_user_id, 'user', 'download.' || v_status, 'product', p_product_id::text, '{}'::jsonb);

  return query select v_status, case when v_status = 'ok' then v_path end;
end;
$$;

-- -----------------------------------------------------------------------------
-- accept_legal_terms(): consentimento pós-cadastro (ex.: 1º login com Google) ou
-- atualização de versão dos termos / opt-in de marketing. Chamada pelo próprio usuário.
-- -----------------------------------------------------------------------------
create or replace function public.accept_legal_terms(
  p_terms_version   text,
  p_privacy_version text,
  p_marketing       boolean default false,
  p_source          text default 'account_settings'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_terms_version   is null or p_terms_version   !~ '^[A-Za-z0-9._-]{1,20}$'
  or p_privacy_version is null or p_privacy_version !~ '^[A-Za-z0-9._-]{1,20}$' then
    raise exception 'INVALID_VERSION' using errcode = '22023';
  end if;
  if p_source not in ('oauth_first_login', 'account_settings') then
    raise exception 'INVALID_SOURCE' using errcode = '22023';
  end if;

  update public.profiles
     set lgpd_consent_at  = now(),
         terms_version    = p_terms_version,
         privacy_version  = p_privacy_version,
         marketing_opt_in = coalesce(p_marketing, false)
   where id = v_uid;

  insert into public.consent_records (user_id, document, document_version, granted, source)
  values (v_uid, 'terms',     p_terms_version,   true,                         p_source),
         (v_uid, 'privacy',   p_privacy_version, true,                         p_source),
         (v_uid, 'marketing', p_privacy_version, coalesce(p_marketing, false), p_source);
end;
$$;

-- -----------------------------------------------------------------------------
-- export_my_data(): portabilidade (LGPD art. 18, II e V). SECURITY INVOKER:
-- roda com as permissões do usuário, logo a RLS garante que só sai o que é dele.
-- O e-mail vem da sessão (auth) e é acrescentado pelo app.
-- -----------------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'generated_at', now(),
    'user_id',      (select auth.uid()),
    'profile',      (select to_jsonb(p) - 'tax_id_encrypted'
                       from public.profiles p where p.id = (select auth.uid())),
    'consents',     coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at)
                                from public.consent_records c where c.user_id = (select auth.uid())), '[]'::jsonb),
    'orders',       coalesce((select jsonb_agg(
                                       (to_jsonb(o) - 'billing_tax_id_encrypted')
                                       || jsonb_build_object('items',
                                            coalesce((select jsonb_agg(to_jsonb(oi))
                                                        from public.order_items oi where oi.order_id = o.id), '[]'::jsonb))
                                       order by o.created_at)
                                from public.orders o where o.user_id = (select auth.uid())), '[]'::jsonb),
    'library',      coalesce((select jsonb_agg(to_jsonb(l) order by l.granted_at)
                                from public.user_library l where l.user_id = (select auth.uid())), '[]'::jsonb),
    'lgpd_requests', coalesce((select jsonb_agg(to_jsonb(r) order by r.requested_at)
                                 from public.lgpd_requests r where r.user_id = (select auth.uid())), '[]'::jsonb)
  );
$$;

-- -----------------------------------------------------------------------------
-- anonymize_user_data(): 1º passo da exclusão de conta (servidor, chave secreta).
-- Mantém o que a lei obriga (valores, datas, CPF/CNPJ cifrado p/ fins fiscais)
-- e remove/anonimiza o resto. Depois o servidor chama auth.admin.deleteUser(),
-- que apaga perfil/biblioteca em cascata e desvincula os pedidos (SET NULL).
-- -----------------------------------------------------------------------------
create or replace function public.anonymize_user_data(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.orders
     set customer_name    = null,
         customer_email   = null,
         shipping_address = case when shipping_address is null then null
                                 else jsonb_strip_nulls(jsonb_build_object(
                                        'city',  shipping_address -> 'city',
                                        'state', shipping_address -> 'state')) end,
         anonymized_at    = now()
   where user_id = p_user_id;

  update public.profiles
     set full_name = null, phone = null, tax_id_encrypted = null, tax_id_last4 = null,
         marketing_opt_in = false, anonymized_at = now()
   where id = p_user_id;

  delete from public.download_events where user_id = p_user_id;

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id)
  values (p_user_id, 'system', 'user.anonymized', 'user', p_user_id::text);
end;
$$;

-- -----------------------------------------------------------------------------
-- Métricas do painel admin (security_invoker: respeita a RLS de quem consulta)
-- -----------------------------------------------------------------------------
create view public.admin_sales_daily
with (security_invoker = true) as
select (o.paid_at at time zone 'America/Sao_Paulo')::date as day,
       count(*)                                          as orders,
       sum(o.subtotal_cents)                             as subtotal_cents,
       sum(o.discount_cents)                             as discount_cents,
       sum(o.shipping_cents)                             as shipping_cents,
       sum(o.total_cents)                                as total_cents
  from public.orders o
 where o.status = 'paid'
 group by 1;

create view public.admin_product_sales
with (security_invoker = true) as
select oi.product_id,
       oi.format,
       max(oi.product_title)  as product_title,
       sum(oi.quantity)       as units,
       sum(oi.total_cents)    as revenue_cents
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
 where o.status = 'paid'
 group by oi.product_id, oi.format;
