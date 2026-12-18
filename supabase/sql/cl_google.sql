-- Google sign-in (18.12.2026) for CerviniaLive and Trip Finder - same Supabase project.
-- Run once in the Supabase SQL editor.

-- 1. A first Google sign-in has no profile: the page asks for a username and calls this.
--    It writes the profile of the signed-in user only (auth.uid()), never anybody else's.
create or replace function public.cl_register_oauth(p_username text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  em  text;
  nm  text := trim(coalesce(p_username, ''));
begin
  if uid is null then raise exception 'not signed in'; end if;
  if length(nm) < 2 or length(nm) > 24 then raise exception 'username must be 2-24 characters'; end if;
  if exists (select 1 from profiles where lower(username) = lower(nm) and id <> uid) then
    raise exception 'username taken';
  end if;
  select email into em from auth.users where id = uid;
  if exists (select 1 from profiles where id = uid) then
    -- a profile made by a trigger, without a name yet
    update profiles set username = nm where id = uid and (username is null or username = '');
  else
    insert into profiles (id, username, email, internal_email) values (uid, nm, em, em);
  end if;
end;
$$;
revoke all on function public.cl_register_oauth(text) from public, anon;
grant execute on function public.cl_register_oauth(text) to authenticated;

-- 2. Trip Finder: the saved searches of a signed-in traveller, one row per user.
create table if not exists public.tf_saved (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.tf_saved enable row level security;
drop policy if exists tf_saved_own_select on public.tf_saved;
drop policy if exists tf_saved_own_insert on public.tf_saved;
drop policy if exists tf_saved_own_update on public.tf_saved;
drop policy if exists tf_saved_own_delete on public.tf_saved;
create policy tf_saved_own_select on public.tf_saved for select to authenticated using (user_id = auth.uid());
create policy tf_saved_own_insert on public.tf_saved for insert to authenticated with check (user_id = auth.uid());
create policy tf_saved_own_update on public.tf_saved for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tf_saved_own_delete on public.tf_saved for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.tf_saved to authenticated;
