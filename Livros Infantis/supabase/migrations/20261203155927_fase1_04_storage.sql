-- =============================================================================
-- Fase 1 · 04 — Storage: buckets e políticas
--   public-catalog : público (capas e prévias JÁ com marca d'água), leitura via URL
--                    pública do CDN. Sem política SELECT → ninguém LISTA o bucket.
--   private-books  : 100% privado. Nenhuma política para anon/cliente. O download
--                    acontece só por Signed URL de 60 s criada pela Edge Function
--                    com a chave secreta, depois de public.register_download().
--   Escrita nos dois buckets: somente admin (com MFA, via private.is_admin()).
--
--   Limite de tamanho: 50 MB por arquivo, que é o teto global de upload do plano
--   Free. Para PDFs maiores, aumente o limite global no painel (plano pago) e
--   depois o file_size_limit do bucket.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-catalog', 'public-catalog', true,  5242880,  array['image/webp', 'image/jpeg', 'image/png', 'image/avif']),
  ('private-books',  'private-books',  false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "loja: admin lê objetos"
  on storage.objects for select to authenticated
  using (bucket_id in ('public-catalog', 'private-books') and (select private.is_admin()));

create policy "loja: admin envia objetos"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('public-catalog', 'private-books') and (select private.is_admin()));

create policy "loja: admin atualiza objetos"
  on storage.objects for update to authenticated
  using (bucket_id in ('public-catalog', 'private-books') and (select private.is_admin()))
  with check (bucket_id in ('public-catalog', 'private-books') and (select private.is_admin()));

create policy "loja: admin exclui objetos"
  on storage.objects for delete to authenticated
  using (bucket_id in ('public-catalog', 'private-books') and (select private.is_admin()));
