-- ============================================================
-- RPCs: invite redemption, Y.Doc persistence (CAS), archive
-- tree operations, full-text search
-- ============================================================

-- Redeem an invite token. SECURITY DEFINER because the caller is not yet a
-- member (so RLS would hide both the invite and the membership table).
create function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite invites%rowtype;
  v_user uuid := auth.uid();
  v_inserted boolean;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;

  select * into v_invite from invites where token = p_token;

  if v_invite.id is null then
    raise exception 'invalid invite';
  end if;
  if v_invite.expires_at is not null and v_invite.expires_at < now() then
    raise exception 'invite expired';
  end if;
  if v_invite.max_uses is not null and v_invite.use_count >= v_invite.max_uses then
    raise exception 'invite exhausted';
  end if;

  insert into workspace_members (workspace_id, user_id, role)
  values (v_invite.workspace_id, v_user, 'member')
  on conflict (workspace_id, user_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted then
    update invites set use_count = use_count + 1 where id = v_invite.id;
  end if;

  return v_invite.workspace_id;
end;
$$;

-- Persist a page's Yjs document state with optimistic concurrency (CAS).
-- SECURITY INVOKER: pages RLS applies, so only workspace members can write.
-- Returns the new version, or NULL when p_expected_version is stale —
-- the caller must refetch, Y.applyUpdate-merge, and retry.
create function public.save_ydoc(
  p_page_id uuid,
  p_state text,
  p_text_content text,
  p_expected_version integer
)
returns integer
language sql
as $$
  update pages
  set ydoc_state = p_state,
      text_content = coalesce(p_text_content, text_content),
      ydoc_version = ydoc_version + 1
  where id = p_page_id and ydoc_version = p_expected_version
  returning ydoc_version;
$$;

-- Archive a page and its whole subtree. SECURITY INVOKER (RLS applies).
create function public.archive_page(p_page_id uuid)
returns void
language sql
as $$
  with recursive subtree as (
    select id from pages where id = p_page_id
    union all
    select p.id from pages p join subtree s on p.parent_id = s.id
  )
  update pages
  set is_archived = true,
      archived_at = now()
  where id in (select id from subtree);
$$;

-- Restore a page and its subtree. If the original parent is still archived
-- (or gone), the restored page is re-parented to the workspace root.
create function public.restore_page(p_page_id uuid)
returns void
language plpgsql
as $$
declare
  v_parent uuid;
begin
  select parent_id into v_parent from pages where id = p_page_id;

  if v_parent is not null and exists (
    select 1 from pages where id = v_parent and is_archived
  ) then
    update pages set parent_id = null where id = p_page_id;
  end if;

  with recursive subtree as (
    select id from pages where id = p_page_id
    union all
    select p.id from pages p join subtree s on p.parent_id = s.id
  )
  update pages
  set is_archived = false,
      archived_at = null
  where id in (select id from subtree);
end;
$$;

-- Full-text search over titles + extracted body text. SECURITY INVOKER.
create function public.search_pages(p_workspace_id uuid, p_query text)
returns table (
  id uuid,
  title text,
  icon text,
  snippet text,
  rank real
)
language sql
stable
as $$
  select
    p.id,
    p.title,
    p.icon,
    ts_headline(
      'simple',
      p.text_content,
      websearch_to_tsquery('simple', p_query),
      -- custom markers instead of <b>: ts_headline does NOT html-escape the
      -- document text, so emitting HTML would be an XSS vector. The client
      -- splits on these markers and renders highlights as React nodes.
      'MaxWords=12, MinWords=6, MaxFragments=1, StartSel=⟪, StopSel=⟫'
    ) as snippet,
    ts_rank(p.fts, websearch_to_tsquery('simple', p_query)) as rank
  from pages p
  where p.workspace_id = p_workspace_id
    and not p.is_archived
    and (p_query <> '')
    and p.fts @@ websearch_to_tsquery('simple', p_query)
  order by rank desc, p.updated_at desc
  limit 20;
$$;
