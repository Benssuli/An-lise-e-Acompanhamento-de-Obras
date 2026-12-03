-- =============================================================================
-- Fase 1 · 05 — Correção apontada pelo Security Advisor (lint 0029)
--   `public.accept_legal_terms` era SECURITY DEFINER exposta na Data API.
--   A lógica privilegiada passa para `private.accept_legal_terms` (fora da API) e
--   a função pública vira um invólucro SECURITY INVOKER com a mesma assinatura,
--   então o app continua chamando `rpc('accept_legal_terms', …)` sem mudanças.
-- =============================================================================

create or replace function private.accept_legal_terms(
  p_terms_version   text,
  p_privacy_version text,
  p_marketing       boolean,
  p_source          text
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
  if p_source is null or p_source not in ('oauth_first_login', 'account_settings') then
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

revoke all on function private.accept_legal_terms(text, text, boolean, text) from public, anon, authenticated;
grant execute on function private.accept_legal_terms(text, text, boolean, text) to authenticated;

create or replace function public.accept_legal_terms(
  p_terms_version   text,
  p_privacy_version text,
  p_marketing       boolean default false,
  p_source          text default 'account_settings'
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.accept_legal_terms(p_terms_version, p_privacy_version, p_marketing, p_source);
$$;

revoke all on function public.accept_legal_terms(text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.accept_legal_terms(text, text, boolean, text) to authenticated;
