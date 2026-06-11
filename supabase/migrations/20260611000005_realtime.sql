-- ============================================================
-- Realtime authorization (private channels) + page-tree fanout
--
-- Channel topics:
--   page:{page_id}        Yjs document sync + presence for one page
--   workspace:{ws_id}     workspace-wide notifications (sidebar refresh)
--
-- Channels are joined with { private: true }, which makes Realtime
-- enforce the realtime.messages policies below per JWT.
-- ============================================================

-- Receive (SELECT) — members may listen to their pages' and workspaces' topics.
create policy "members can receive page and workspace channels"
  on realtime.messages for select
  to authenticated
  using (
    (
      realtime.topic() like 'page:%'
      and exists (
        select 1
        from public.pages p
        join public.workspace_members m on m.workspace_id = p.workspace_id
        where m.user_id = (select auth.uid())
          and p.id::text = substring(realtime.topic() from 6)
      )
    )
    or (
      realtime.topic() like 'workspace:%'
      and exists (
        select 1
        from public.workspace_members m
        where m.user_id = (select auth.uid())
          and m.workspace_id::text = substring(realtime.topic() from 11)
      )
    )
  );

-- Send (INSERT) — same predicate.
create policy "members can send to page and workspace channels"
  on realtime.messages for insert
  to authenticated
  with check (
    (
      realtime.topic() like 'page:%'
      and exists (
        select 1
        from public.pages p
        join public.workspace_members m on m.workspace_id = p.workspace_id
        where m.user_id = (select auth.uid())
          and p.id::text = substring(realtime.topic() from 6)
      )
    )
    or (
      realtime.topic() like 'workspace:%'
      and exists (
        select 1
        from public.workspace_members m
        where m.user_id = (select auth.uid())
          and m.workspace_id::text = substring(realtime.topic() from 11)
      )
    )
  );

-- ---------- server-authoritative sidebar fanout ----------
-- Any change to the page tree (not Y.Doc saves — note the UPDATE OF column
-- list) broadcasts a tiny event on the workspace topic; clients refetch.
create function public.broadcast_page_tree_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workspace uuid;
  v_page uuid;
begin
  if tg_op = 'DELETE' then
    v_workspace := old.workspace_id;
    v_page := old.id;
  else
    v_workspace := new.workspace_id;
    v_page := new.id;
  end if;

  perform realtime.send(
    jsonb_build_object('page_id', v_page, 'op', tg_op),
    'tree-changed',
    'workspace:' || v_workspace::text,
    true  -- private channel
  );
  return null;
end;
$$;

create trigger pages_tree_broadcast
  after insert
  or update of title, icon, parent_id, position, is_archived, cover_path, is_published
  or delete
  on public.pages
  for each row execute function public.broadcast_page_tree_changes();
