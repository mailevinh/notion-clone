-- ============================================================
-- Storage buckets + object policies
--
-- Object path conventions (the app stores PATHS in the database,
-- never full URLs, so buckets can be made private later and the
-- whole project can move to a self-hosted stack without rewrites):
--   covers/  {workspace_id}/{page_id}/{uuid}.{ext}
--   uploads/ {workspace_id}/{page_id}/{uuid}.{ext}
--   avatars/ {user_id}/{filename}
-- ============================================================

insert into storage.buckets (id, name, public)
values
  ('covers', 'covers', true),
  ('uploads', 'uploads', true),
  ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Workspace-scoped buckets: first folder of the object path is the
-- workspace id; only members of that workspace may write.
create policy "members write covers"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'covers'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

create policy "members update covers"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'covers'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

create policy "members delete covers"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'covers'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

create policy "members write uploads"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'uploads'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

create policy "members update uploads"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'uploads'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

create policy "members delete uploads"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'uploads'
    and public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

-- Avatars: first folder is the user's own id.
create policy "users write their avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "users update their avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "users delete their avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Authenticated reads via the storage API (the public-URL endpoint already
-- works because the buckets are public).
create policy "authenticated can read app buckets"
  on storage.objects for select
  to authenticated
  using (bucket_id in ('covers', 'uploads', 'avatars'));
