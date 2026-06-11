-- ============================================================
-- Row Level Security
-- ============================================================

-- Security-definer membership helpers avoid recursive RLS lookups
-- (workspace_members policies referencing workspace_members).
create function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = p_workspace_id and user_id = auth.uid()
  );
$$;

create function public.is_workspace_owner(p_workspace_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from workspace_members
    where workspace_id = p_workspace_id and user_id = auth.uid() and role = 'owner'
  );
$$;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invites enable row level security;
alter table public.pages enable row level security;

-- ---------- profiles ----------
-- Friends-scale app: any signed-in user may read names/avatars (needed to
-- render member lists and presence for people you share a workspace with).
create policy "profiles are readable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "users update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------- workspaces ----------
create policy "members can read their workspaces"
  on public.workspaces for select
  to authenticated
  using (public.is_workspace_member(id));

create policy "users create workspaces they own"
  on public.workspaces for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

create policy "owners update their workspaces"
  on public.workspaces for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "owners delete their workspaces"
  on public.workspaces for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- ---------- workspace_members ----------
-- No INSERT policy on purpose: memberships are created only by the
-- workspace trigger and the accept_invite() RPC (both security definer).
create policy "members can see the member list"
  on public.workspace_members for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "members can leave, owners can kick"
  on public.workspace_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_workspace_owner(workspace_id)
  );

-- ---------- invites ----------
-- Token redemption never reads this table from the client; only via RPC.
create policy "members can see invites"
  on public.invites for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "members can create invites"
  on public.invites for insert
  to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = (select auth.uid())
  );

create policy "members can revoke invites"
  on public.invites for delete
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- ---------- pages ----------
create policy "members can read pages"
  on public.pages for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "members can create pages"
  on public.pages for insert
  to authenticated
  with check (public.is_workspace_member(workspace_id));

create policy "members can update pages"
  on public.pages for update
  to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "members can delete pages"
  on public.pages for delete
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- Published pages are readable by anyone (used by the public /p/[id] route).
create policy "published pages are public"
  on public.pages for select
  to anon
  using (is_published and not is_archived);
