-- Testes da Fase 4 (rotinas de manutenção). Roda depois de 10_fase1_tests.sql.
\set ON_ERROR_STOP 1
\set QUIET 1

\echo '== manutenção: expirar pedidos e reter dados =='
reset role;
select set_config('request.jwt.claims', '', false);
insert into public.orders (id, user_id, subtotal_cents, total_cents, payment_provider, idempotency_key, created_at)
values ('e1000000-0000-0000-0000-000000000001', null, 1000, 1000, 'mercadopago', gen_random_uuid(), now() - interval '3 days'),
       ('e1000000-0000-0000-0000-000000000002', null, 1000, 1000, 'mercadopago', gen_random_uuid(), now() - interval '1 hour');
insert into public.webhook_events (provider, event_id, event_type, payload, received_at)
values ('mercadopago', 'old-evt', 'payment', '{"payer":{"email":"x@y.test"}}', now() - interval '100 days'),
       ('mercadopago', 'new-evt', 'payment', '{"payer":{"email":"x@y.test"}}', now());
insert into public.download_events (user_id, product_id, created_at)
values ('00000000-0000-0000-0000-0000000000c2', '22222222-2222-2222-2222-222222222222', now() - interval '13 months'),
       ('00000000-0000-0000-0000-0000000000c2', '22222222-2222-2222-2222-222222222222', now());

do $$
declare r jsonb;
begin
  assert private.expire_stale_orders() >= 1, 'expira pedido antigo';
  assert (select status from public.orders where id = 'e1000000-0000-0000-0000-000000000001') = 'cancelled', 'antigo cancelado';
  assert (select status from public.orders where id = 'e1000000-0000-0000-0000-000000000002') = 'pending', 'recente intacto';
  r := private.purge_operational_data();
  assert (r->>'webhook_payloads_cleared')::int >= 1 and (r->>'download_events_deleted')::int >= 1, 'purga executada';
  assert (select payload = '{}'::jsonb from public.webhook_events where event_id = 'old-evt'), 'payload antigo esvaziado';
  assert (select payload <> '{}'::jsonb from public.webhook_events where event_id = 'new-evt'), 'payload recente mantido';
  assert not exists (select 1 from public.download_events where created_at < now() - interval '12 months'), 'downloads antigos apagados';
  assert exists (select 1 from public.audit_logs where action = 'orders.expired'), 'auditado';
end $$;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","aal":"aal2"}', false);
select tests.expect_error($$select private.expire_stale_orders()$$, '42501');
select tests.expect_error($$select private.purge_operational_data()$$, '42501');
reset role;

\echo 'TODOS OS TESTES DA FASE 4 PASSARAM'
