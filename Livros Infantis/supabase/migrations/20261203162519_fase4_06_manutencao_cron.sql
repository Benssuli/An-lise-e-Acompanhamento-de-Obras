-- =============================================================================
-- Fase 4 · 06 — Rotinas de manutenção (retenção LGPD + limpeza operacional)
--   * Pedidos 'pending' há mais de 48 h viram 'cancelled' (a preferência do
--     Mercado Pago expira em 24 h; a folga cobre Pix pago no limite). Pagamento
--     que chegar depois cai em fulfill_paid_order → 'invalid_state' + needs_review.
--   * webhook_events: payload esvaziado após 90 dias (contém e-mail/CPF do pagador).
--   * download_events: apagados após 12 meses (prazo informado na Política).
-- As funções ficam em `private`, sem EXECUTE para anon/authenticated.
-- O agendamento usa pg_cron quando a extensão existe (no Supabase existe).
-- =============================================================================

create or replace function private.expire_stale_orders(p_older_than interval default interval '48 hours')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.orders
       set status = 'cancelled'
     where status = 'pending'
       and created_at < now() - p_older_than
    returning id
  )
  select count(*) into v_count from expired;

  if v_count > 0 then
    insert into public.audit_logs (actor_type, action, entity_type, metadata)
    values ('system', 'orders.expired', 'orders', jsonb_build_object('count', v_count, 'older_than', p_older_than::text));
  end if;
  return v_count;
end;
$$;

create or replace function private.purge_operational_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_webhooks  integer;
  v_downloads integer;
begin
  update public.webhook_events
     set payload = '{}'::jsonb
   where received_at < now() - interval '90 days'
     and payload <> '{}'::jsonb;
  get diagnostics v_webhooks = row_count;

  delete from public.download_events
   where created_at < now() - interval '12 months';
  get diagnostics v_downloads = row_count;

  if v_webhooks + v_downloads > 0 then
    insert into public.audit_logs (actor_type, action, entity_type, metadata)
    values ('system', 'retention.purged', 'maintenance',
            jsonb_build_object('webhook_payloads_cleared', v_webhooks, 'download_events_deleted', v_downloads));
  end if;
  return jsonb_build_object('webhook_payloads_cleared', v_webhooks, 'download_events_deleted', v_downloads);
end;
$$;

revoke all on function private.expire_stale_orders(interval) from public, anon, authenticated;
revoke all on function private.purge_operational_data()       from public, anon, authenticated;
grant execute on function private.expire_stale_orders(interval) to service_role;
grant execute on function private.purge_operational_data()       to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    -- horários em UTC: 03:15 e 03:45 em Brasília
    perform cron.schedule('expire-stale-orders',    '15 6 * * *', 'select private.expire_stale_orders()');
    perform cron.schedule('purge-operational-data', '45 6 * * *', 'select private.purge_operational_data()');
  else
    raise notice 'pg_cron indisponível: rotinas criadas, mas não agendadas';
  end if;
end;
$$;
