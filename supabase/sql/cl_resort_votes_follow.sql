-- ─────────────────────────────────────────────────────────────────────────
-- "Tell me when it is ready": following a resort request (Yossi, 29.11.2026)
--
-- A vote stays anonymous. With it the page sends a random token, kept only
-- on the voter's device. Whoever is signed in - at once, or after signing
-- in or registering from the thank-you line - hands the token back through
-- cl_vote_follow(), and the vote is tied to his account, to be told when the
-- resort is ready. Nobody can tie a vote to someone else: only the token's
-- holder can, only to himself, and only within a day of the vote.
--
-- Run the whole block at once. The revokes are part of it: in this project
-- new objects are born granted to anon.
-- ─────────────────────────────────────────────────────────────────────────

alter table public.cl_resort_votes add column if not exists token   uuid;
alter table public.cl_resort_votes add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.cl_resort_votes add column if not exists follow_at timestamptz;
create unique index if not exists cl_resort_votes_token on public.cl_resort_votes (token) where token is not null;

-- the voter may send the token with the vote; nothing else changes
revoke all on public.cl_resort_votes from public, anon, authenticated;
grant insert (resorts, other, lang, token) on public.cl_resort_votes to anon, authenticated;
-- (RLS stays on; the insert policy from cl_resort_votes.sql is unchanged)

-- tie a vote to the signed-in account, by its token
create or replace function public.cl_vote_follow(p_token uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null or p_token is null then return false; end if;
  update cl_resort_votes
     set user_id = auth.uid(), follow_at = now()
   where token = p_token
     and (user_id is null or user_id = auth.uid())
     and created_at > now() - interval '1 day';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.cl_vote_follow(uuid) from public, anon, authenticated;
grant execute on function public.cl_vote_follow(uuid) to authenticated;

-- the admin's view: who asked to be told, per resort (counts, and the names)
create or replace function public.cl_resort_votes_followers()
returns table (resort text, username text, at timestamptz)
language sql security definer set search_path = public stable as $$
  select r, p.username, v.follow_at
    from (select id, user_id, follow_at, unnest(resorts) as r from cl_resort_votes where user_id is not null
          union all
          select id, user_id, follow_at, '✏️ ' || lower(btrim(other)) from cl_resort_votes where user_id is not null and btrim(other) <> '') v
    left join profiles p on p.id = v.user_id
   where public.cl_is_admin()
   order by 1, 3;
$$;
revoke all on function public.cl_resort_votes_followers() from public, anon, authenticated;
grant execute on function public.cl_resort_votes_followers() to authenticated;
