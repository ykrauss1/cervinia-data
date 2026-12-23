-- ─────────────────────────────────────────────────────────────────────────
-- Friends, "who brings what" (Yossi, 23.12.2026): one shared list for a
-- friends group (the groups of the map, cl_friends*.sql). The things the
-- group needs once - the hot plate, the urn, wine for Kiddush - each with the
-- member who brings it. Every member sees the list, adds lines, takes a line
-- ("I'm bringing it"), marks it packed, and may delete any line. A deleted line stays on
-- the list crossed out, with who deleted it (Yossi), and can be brought back.
-- Each member's own packing list stays on his phone, as before.
--
-- Run after cl_friends*.sql. Run the whole block at once. The revokes are
-- part of it: in this project new objects are born granted to anon, so a
-- create without a revoke beside it is a hole.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.cl_group_pack (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.cl_groups(id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 80),
  brings      uuid references auth.users(id) on delete set null,
  packed      boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  deleted_by  uuid references auth.users(id) on delete set null,
  deleted_at  timestamptz
);
alter table public.cl_group_pack add column if not exists deleted_by uuid references auth.users(id) on delete set null;
alter table public.cl_group_pack add column if not exists deleted_at timestamptz;
create index if not exists cl_group_pack_group on public.cl_group_pack (group_id, created_at);

alter table public.cl_group_pack enable row level security;
revoke all on table public.cl_group_pack from public, anon, authenticated;
grant all on table public.cl_group_pack to service_role;

create or replace function public.cl_is_member(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from cl_group_members m where m.group_id = p_group and m.user_id = auth.uid());
$$;

-- The list: each line, who brings it (his name in the group), whether that is me.
create or replace function public.cl_pack_list(p_group uuid)
returns table (id uuid, text text, who text, mine boolean, packed boolean, del_who text, deleted boolean)
language plpgsql security definer set search_path = public as $$
begin
  if not cl_is_member(p_group) then raise exception 'not a member of this group'; end if;
  return query
    select p.id, p.text, m.name, p.brings = auth.uid(), p.packed,
           coalesce(d.name, case when p.deleted_at is not null then '?' end), p.deleted_at is not null
    from cl_group_pack p
    left join cl_group_members m on m.group_id = p.group_id and m.user_id = p.brings
    left join cl_group_members d on d.group_id = p.group_id and d.user_id = p.deleted_by
    where p.group_id = p_group
    order by p.created_at, p.text;
end $$;

-- Add lines (one or many). A line the list already has is skipped. At most 150 lines a group.
create or replace function public.cl_pack_add(p_group uuid, p_items text[])
returns int language plpgsql security definer set search_path = public as $$
declare t text; n int := 0;
begin
  if not cl_is_member(p_group) then raise exception 'not a member of this group'; end if;
  foreach t in array coalesce(p_items, '{}') loop
    t := left(btrim(t), 80);
    continue when t = '';
    -- a deleted line of the same name comes back instead of a second one
    if exists (select 1 from cl_group_pack x where x.group_id = p_group and lower(x.text) = lower(t)) then
      update cl_group_pack x set deleted_by = null, deleted_at = null
        where x.group_id = p_group and lower(x.text) = lower(t) and x.deleted_at is not null;
      continue;
    end if;
    if (select count(*) from cl_group_pack x where x.group_id = p_group) >= 150 then
      raise exception '150 lines are enough - delete some first';
    end if;
    insert into cl_group_pack (group_id, text, created_by) values (p_group, t, auth.uid());
    n := n + 1;
  end loop;
  update cl_groups set last_used = now() where id = p_group;
  return n;
end $$;

-- "I'm bringing it" (p_take true) or "not me after all" (false: only one's own line).
create or replace function public.cl_pack_take(p_id uuid, p_take boolean)
returns void language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select group_id into g from cl_group_pack where id = p_id;
  if g is null or not cl_is_member(g) then raise exception 'no such line'; end if;
  if p_take then
    update cl_group_pack set brings = auth.uid(), packed = false where id = p_id;
  else
    update cl_group_pack set brings = null, packed = false where id = p_id and brings = auth.uid();
  end if;
end $$;

-- Packed: by the one who brings it.
create or replace function public.cl_pack_packed(p_id uuid, p_packed boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update cl_group_pack set packed = coalesce(p_packed, false) where id = p_id and brings = auth.uid();
end $$;

-- Delete a line: any member of the group (Yossi: everyone may add and delete). It stays crossed out with
-- the name of who deleted it; p_back true brings it back. Lines deleted more than 30 days ago go for good.
create or replace function public.cl_pack_del(p_id uuid, p_back boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  select group_id into g from cl_group_pack where id = p_id;
  if g is null or not cl_is_member(g) then raise exception 'no such line'; end if;
  if p_back then
    update cl_group_pack set deleted_by = null, deleted_at = null where id = p_id;
  else
    update cl_group_pack set deleted_by = auth.uid(), deleted_at = now(), brings = null, packed = false where id = p_id;
  end if;
  delete from cl_group_pack where group_id = g and deleted_at < now() - interval '30 days';
end $$;

revoke all on function public.cl_is_member(uuid)            from public, anon, authenticated;
revoke all on function public.cl_pack_list(uuid)            from public, anon;
revoke all on function public.cl_pack_add(uuid, text[])     from public, anon;
revoke all on function public.cl_pack_take(uuid, boolean)   from public, anon;
revoke all on function public.cl_pack_packed(uuid, boolean) from public, anon;
revoke all on function public.cl_pack_del(uuid, boolean)           from public, anon;
grant execute on function public.cl_pack_list(uuid)            to authenticated;
grant execute on function public.cl_pack_add(uuid, text[])     to authenticated;
grant execute on function public.cl_pack_take(uuid, boolean)   to authenticated;
grant execute on function public.cl_pack_packed(uuid, boolean) to authenticated;
grant execute on function public.cl_pack_del(uuid, boolean)           to authenticated;
