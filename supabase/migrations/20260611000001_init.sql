-- ============================================================
-- Core schema: profiles, workspaces, members, invites, pages
-- ============================================================

-- ---------- profiles (1:1 with auth.users) ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- workspaces ----------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text,
  owner_id uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  -- references profiles (not auth.users) so PostgREST can embed
  -- profiles(display_name, avatar_url) when listing members; profiles
  -- cascade from auth.users, so deletion semantics are identical
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id);

-- The owner becomes a member automatically. Security definer so the insert
-- bypasses workspace_members RLS (clients may never insert memberships).
create function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger on_workspace_created
  after insert on public.workspaces
  for each row execute function public.handle_new_workspace();

-- ---------- invites (shareable join links) ----------
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz default (now() + interval '7 days'),
  max_uses integer,                       -- null = unlimited
  use_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- pages ----------
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  parent_id uuid references public.pages (id) on delete cascade,
  title text not null default '',
  icon text,                              -- emoji shown in tree + header
  cover_path text,                        -- storage object path in the 'covers' bucket
  position double precision not null default 0,  -- fractional ordering among siblings
  ydoc_state text,                        -- base64(Y.encodeStateAsUpdate(doc)); null = empty doc
  ydoc_version integer not null default 0,        -- optimistic-concurrency counter
  text_content text not null default '',  -- plain text extracted from the Y.Doc, for search
  fts tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(text_content, ''))
  ) stored,
  is_archived boolean not null default false,
  archived_at timestamptz,
  is_published boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pages_tree_idx on public.pages (workspace_id, parent_id, position)
  where not is_archived;
create index pages_fts_idx on public.pages using gin (fts);
create index pages_workspace_archived_idx on public.pages (workspace_id)
  where is_archived;
create index pages_parent_idx on public.pages (parent_id);

-- keep updated_at fresh
create function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger pages_updated_at
  before update on public.pages
  for each row execute function public.handle_updated_at();

-- A page's parent must live in the same workspace (guards against client bugs).
create function public.check_page_parent_workspace()
returns trigger
language plpgsql
as $$
begin
  if new.parent_id is not null then
    if not exists (
      select 1 from public.pages p
      where p.id = new.parent_id and p.workspace_id = new.workspace_id
    ) then
      raise exception 'parent page must belong to the same workspace';
    end if;
  end if;
  return new;
end;
$$;

create trigger pages_parent_same_workspace
  before insert or update of parent_id on public.pages
  for each row execute function public.check_page_parent_workspace();
