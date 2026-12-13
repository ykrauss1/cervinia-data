-- ─────────────────────────────────────────────────────────────────────────
-- Friends, a meeting point (Yossi, 13.12.2026): spontaneous ("meet at the
-- hut now") or set for a time ("lunch at 12:30 at Plan Maison").
--
-- A member of a group sets a point - a place on the map with its name - and
-- a time, or none for "now". Each member answers: coming, late, not coming,
-- with how many minutes away he is by the navigation. Everybody in the group
-- sees the point on the map, who is coming and how far each one is; the
-- others' phones ring once when it is set (push-send, {meet: id}).
--
-- A point ends three hours after its time and is swept away a day later.
--
-- Run after cl_friends*.sql. Run the whole block at once. The revokes are
-- part of it: in this project new objects are born granted to anon, so a
-- create without a revoke beside it is a hole.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.cl_meets (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.cl_groups(id) on delete cascade,
  created_by  uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  lat         double precision not null check (lat between -90 and 90),
  lon         double precision not null check (lon between -180 and 180),
  at          timestamptz,                       -- null: now
  note        text check (note is null or char_length(note) <= 120),
  created_at  timestamptz not null default now(),
  ends_at     timestamptz not null
);
create index if not exists cl_meets_group on public.cl_meets (group_id, ends_at);

create table if not exists public.cl_meet_replies (
  meet_id     uuid not null references public.cl_meets(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  status      text not null check (status in ('yes', 'late', 'no')),
  eta_min     int check (eta_min is null or eta_min between 0 and 600),
  updated_at  timestamptz not null default now(),
  primary key (meet_id, user_id)
);

alter table public.cl_meets        enable row level security;
alter table public.cl_meet_replies enable row level security;
revoke all on table public.cl_meets        from public, anon, authenticated;
revoke all on table public.cl_meet_replies from public, anon, authenticated;
grant all on table public.cl_meets        to service_role;
grant all on table public.cl_meet_replies to service_role;

-- Set a point. Returns its id.
create or replace function public.cl_meet_set(p_group uuid, p_name text, p_lat double precision,
                                              p_lon double precision, p_at timestamptz, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not exists (select 1 from cl_group_members m where m.group_id = p_group and m.user_id = auth.uid()) then
    raise exception 'not a member of this group';
  end if;
  if p_at is not null and (p_at < now() - interval '10 minutes' or p_at > now() + interval '3 days') then
    raise exception 'the time must be within the next three days';
  end if;
  delete from cl_meets where ends_at < now() - interval '1 day';
  if (select count(*) from cl_meets where group_id = p_group and ends_at > now()) >= 5 then
    raise exception 'five meeting points at once are enough - cancel one first';
  end if;
  insert into cl_meets (group_id, created_by, name, lat, lon, at, note, ends_at)
    values (p_group, auth.uid(), left(btrim(p_name), 60), p_lat, p_lon, p_at,
            nullif(left(btrim(coalesce(p_note, '')), 120), ''), coalesce(p_at, now()) + interval '3 hours')
    returning id into v_id;
  insert into cl_meet_replies (meet_id, user_id, status) values (v_id, auth.uid(), 'yes');
  update cl_groups set last_used = now() where id = p_group;
  return v_id;
end $$;

-- Cancel a point: the one who set it, or the group's owner.
create or replace function public.cl_meet_cancel(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from cl_meets t
  where t.id = p_id
    and (t.created_by = auth.uid()
         or exists (select 1 from cl_groups g where g.id = t.group_id and g.owner = auth.uid()));
end $$;

-- Answer: coming, late, or not; with minutes away when known.
create or replace function public.cl_meet_reply(p_id uuid, p_status text, p_eta int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cl_meets t join cl_group_members m on m.group_id = t.group_id
                 where t.id = p_id and m.user_id = auth.uid() and t.ends_at > now()) then
    raise exception 'no such meeting point';
  end if;
  insert into cl_meet_replies (meet_id, user_id, status, eta_min, updated_at)
    values (p_id, auth.uid(), p_status, case when p_eta between 0 and 600 then p_eta end, now())
  on conflict (meet_id, user_id) do update
    set status = excluded.status, eta_min = excluded.eta_min, updated_at = now();
end $$;

-- A group's points now, with every answer.
create or replace function public.cl_group_meets(p_group uuid)
returns table (id uuid, name text, lat double precision, lon double precision, at timestamptz,
               note text, created_at timestamptz, by_name text, mine boolean, can_cancel boolean, replies jsonb)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from cl_group_members m where m.group_id = p_group and m.user_id = auth.uid()) then
    raise exception 'not a member of this group';
  end if;
  return query
    select t.id, t.name, t.lat, t.lon, t.at, t.note, t.created_at,
           coalesce(bm.name, ''), t.created_by = auth.uid(),
           t.created_by = auth.uid() or g.owner = auth.uid(),
           coalesce((select jsonb_agg(jsonb_build_object(
                       'handle', cl_handle(t.group_id, r.user_id), 'name', coalesce(rm.name, ''),
                       'me', r.user_id = auth.uid(), 'status', r.status, 'eta', r.eta_min,
                       'at', r.updated_at) order by r.updated_at)
                     from cl_meet_replies r
                     left join cl_group_members rm on rm.group_id = t.group_id and rm.user_id = r.user_id
                     where r.meet_id = t.id), '[]'::jsonb)
    from cl_meets t
    join cl_groups g on g.id = t.group_id
    left join cl_group_members bm on bm.group_id = t.group_id and bm.user_id = t.created_by
    where t.group_id = p_group and t.ends_at > now()
    order by coalesce(t.at, t.created_at);
end $$;

-- For push-send only: whom to ring for a new point - the other members, on
-- every device where they switched notifications on while signed in. Only
-- a fresh point (ten minutes): a retry must not ring anybody twice later.
create or replace function public.cl_meet_targets(p_id uuid)
returns table (endpoint text, p256dh text, auth text, lang text, group_name text, by_name text,
               place text, at timestamptz, lat double precision)
language sql security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, coalesce(s.lang, 'he'), g.name, coalesce(bm.name, ''), t.name, t.at, t.lat
  from cl_meets t
  join cl_groups g on g.id = t.group_id
  left join cl_group_members bm on bm.group_id = t.group_id and bm.user_id = t.created_by
  join cl_group_members m on m.group_id = t.group_id and m.user_id <> t.created_by
  join push_subs s on s.user_id = m.user_id
  where t.id = p_id and t.created_at > now() - interval '10 minutes';
$$;

-- The ring: like cl_invite_push, it hands the id to push-send and goes.
create or replace function public.cl_meet_push()
returns trigger language plpgsql security definer set search_path = public, net, extensions as $$
declare v_secret text;
begin
  select btrim(value) into v_secret from public.cl_secrets where key = 'push_hook_secret';
  if v_secret is null or v_secret = '' then
    raise warning 'cl_meet_push: no push_hook_secret in cl_secrets, nothing sent';
    return new;
  end if;
  perform net.http_post(
    url := 'https://cdgqodtbdhsqkvcgcdlm.supabase.co/functions/v1/push-send',
    body := jsonb_build_object('meet', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 5000
  );
  return new;
end $$;
drop trigger if exists cl_meets_push on public.cl_meets;
create trigger cl_meets_push after insert on public.cl_meets
  for each row execute function public.cl_meet_push();

-- ── who may call what ────────────────────────────────────────────────────
revoke all on function public.cl_meet_set(uuid, text, double precision, double precision, timestamptz, text) from public, anon;
revoke all on function public.cl_meet_cancel(uuid)            from public, anon;
revoke all on function public.cl_meet_reply(uuid, text, int)  from public, anon;
revoke all on function public.cl_group_meets(uuid)            from public, anon;
revoke all on function public.cl_meet_targets(uuid)           from public, anon, authenticated;
revoke all on function public.cl_meet_push()                  from public, anon, authenticated;
grant execute on function public.cl_meet_set(uuid, text, double precision, double precision, timestamptz, text) to authenticated;
grant execute on function public.cl_meet_cancel(uuid)           to authenticated;
grant execute on function public.cl_meet_reply(uuid, text, int) to authenticated;
grant execute on function public.cl_group_meets(uuid)           to authenticated;
grant execute on function public.cl_meet_targets(uuid)          to service_role;

notify pgrst, 'reload schema';
