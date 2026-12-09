-- =============================================================================
-- Relatórios da loja — copie UMA consulta por vez no SQL Editor do Supabase.
-- Só leitura (SELECT). Nenhuma consulta devolve e-mail, nome ou endereço:
-- números agregados bastam para decidir (LGPD: minimização).
-- Datas no horário de Brasília. Valores em reais.
-- =============================================================================

-- 1. Resumo dos últimos 7 dias (Portão 1 do plano: 2 pedidos/dia)
select count(*)                                   as pedidos_pagos,
       round(count(*) / 7.0, 1)                   as pedidos_por_dia,
       round(coalesce(sum(total_cents), 0) / 100.0, 2)      as faturamento_reais,
       round(avg(total_cents) / 100.0, 2)         as ticket_medio_reais,
       round(coalesce(sum(discount_cents), 0) / 100.0, 2)   as descontos_reais
  from public.orders
 where status = 'paid'
   and paid_at >= now() - interval '7 days';

-- 2. Vendas por dia, últimos 30 dias
select day                     as dia,
       orders                  as pedidos,
       round(total_cents / 100.0, 2)     as faturamento_reais,
       round(discount_cents / 100.0, 2)  as descontos_reais
  from public.admin_sales_daily
 where day >= (now() at time zone 'America/Sao_Paulo')::date - 30
 order by day desc;

-- 3. Produtos mais vendidos (desde o início)
select product_title          as produto,
       format                 as formato,
       units                  as unidades,
       round(revenue_cents / 100.0, 2)  as faturamento_reais
  from public.admin_product_sales
 order by revenue_cents desc
 limit 10;

-- 4. Participação dos kits nos pedidos pagos, 30 dias (Portão 2: 40% ou mais)
select count(*) filter (where tem_kit)                                     as pedidos_com_kit,
       count(*)                                                            as pedidos_pagos,
       round(100.0 * count(*) filter (where tem_kit) / nullif(count(*), 0), 1) as pct_com_kit
  from (select o.id, bool_or(p.kind = 'bundle') as tem_kit
          from public.orders o
          join public.order_items oi on oi.order_id = o.id
          join public.products p     on p.id = oi.product_id
         where o.status = 'paid'
           and o.paid_at >= now() - interval '30 days'
         group by o.id) t;

-- 5. Quem clicou em "Pagar" e não pagou, 7 dias (pedido nasce no clique)
select count(*)                                                                  as checkouts_iniciados,
       count(*) filter (where status = 'paid')                                   as pagos,
       count(*) filter (where status in ('pending', 'cancelled'))                as nao_pagos,
       round(100.0 * count(*) filter (where status = 'paid') / nullif(count(*), 0), 1) as pct_concluidos
  from public.orders
 where created_at >= now() - interval '7 days';

-- 6. Desempenho de cada cupom (só pedidos pagos)
select c.code                                   as cupom,
       c.is_active                              as ativo,
       count(o.id)                              as usos_pagos,
       round(coalesce(sum(o.discount_cents), 0) / 100.0, 2) as desconto_dado_reais,
       round(coalesce(sum(o.total_cents), 0) / 100.0, 2)    as faturamento_reais
  from public.coupons c
  left join public.orders o on o.coupon_id = c.id and o.status = 'paid'
 group by c.code, c.is_active
 order by usos_pagos desc;

-- 7. Clientes que compraram de novo
select count(*) filter (where pedidos >= 2)                                     as clientes_recorrentes,
       count(*)                                                                 as clientes,
       round(100.0 * count(*) filter (where pedidos >= 2) / nullif(count(*), 0), 1) as pct_recorrentes
  from (select user_id, count(*) as pedidos
          from public.orders
         where status = 'paid' and user_id is not null
         group by user_id) t;

-- 8. Compraram e ainda não baixaram (sinal de dúvida ou e-mail perdido)
select p.title                                          as produto,
       count(*) filter (where ul.download_count = 0)    as nunca_baixaram,
       count(*)                                         as acessos_ativos,
       round(avg(ul.download_count), 1)                 as downloads_medios
  from public.user_library ul
  join public.products p on p.id = ul.product_id
 where ul.revoked_at is null
 group by p.title
 order by nunca_baixaram desc;

-- 9. Pedidos marcados para revisar (valor divergente, pagamento após cancelado etc.)
select order_number                                        as pedido,
       status,
       round(total_cents / 100.0, 2)                                 as total_reais,
       (created_at at time zone 'America/Sao_Paulo')::timestamp(0) as criado_em
  from public.orders
 where needs_review
 order by created_at desc;

-- 10. Livro físico com estoque baixo (menos de 5)
select p.title as produto, v.sku, v.stock_quantity as estoque
  from public.product_variants v
  join public.products p on p.id = v.product_id
 where v.format = 'physical' and v.is_active and v.stock_quantity < 5
 order by v.stock_quantity;

-- 11. Rotinas automáticas (pg_cron): últimas execuções
select j.jobname as rotina, d.status, (d.end_time at time zone 'America/Sao_Paulo')::timestamp(0) as terminou_em
  from cron.job_run_details d
  join cron.job j using (jobid)
 order by d.end_time desc
 limit 10;
