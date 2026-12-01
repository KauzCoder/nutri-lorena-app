-- Somente leitura. Rode no SQL do projeto Lovable/Supabase e salve o JSON em import/supabase.json.
-- O arquivo tem dados pessoais: a pasta import/ fica fora do git e da imagem Docker.
-- Senhas e papéis não são exportados (veja docs/migracao-supabase.md).
select json_build_object(
  'users', (select json_agg(json_build_object(
      'id', id, 'email', email,
      'full_name', coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'),
      'email_confirmed_at', email_confirmed_at, 'created_at', created_at))
    from auth.users where deleted_at is null and email is not null and not is_anonymous),
  'posts', (select json_agg(p) from public.posts p),
  'ebooks', (select json_agg(e) from public.ebooks e),
  'store_settings', (select json_agg(s) from public.store_settings s),
  'orders', (select json_agg(o) from public.orders o),
  'purchases', (select json_agg(p) from public.purchases p),
  'delivery_attempts', (select json_agg(d) from public.delivery_attempts d)
) as export;
