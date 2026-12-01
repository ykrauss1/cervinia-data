-- ─────────────────────────────────────────────────────────────────────────
-- The morning nudge: once a day, a notification to the admins' phones that
-- the day's update for the WhatsApp channel is ready (Yossi, 1.12).
--
-- WhatsApp channels cannot be posted to from outside, so the site prepares
-- the text and picture and Yossi sends them. The scraper calls
-- cl_morning_nudge() on each run once the lifts are open; the first call of
-- the day (Cervinia's day) rings the admins through push-send, every later
-- call that day does nothing. The ring opens the site on the channel tab.
--
-- Only devices where an admin switched notifications on while signed in
-- (push_subs.user_id) are rung.
--
-- Run the whole block at once. The revokes are part of it: in this project
-- new objects are born granted to anon, so a create without a revoke beside
-- it is a hole.
-- ─────────────────────────────────────────────────────────────────────────

-- The days already rung. Nobody reads it from outside.
create table if not exists public.cl_nudges (
  day date primary key,
  at  timestamptz not null default now()
);
alter table public.cl_nudges enable row level security;
revoke all on table public.cl_nudges from public, anon, authenticated;
grant all on table public.cl_nudges to service_role;

-- The admins' devices.
create or replace function public.cl_admin_push_targets()
returns table (endpoint text, p256dh text, auth text, lang text)
language sql security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth, coalesce(s.lang, 'he')
  from push_subs s join profiles p on p.id = s.user_id
  where p.is_admin = true;
$$;
revoke all on function public.cl_admin_push_targets() from public, anon, authenticated;
grant execute on function public.cl_admin_push_targets() to service_role;

-- Ring once a day. Returns true when it rang now.
create or replace function public.cl_morning_nudge()
returns boolean
language plpgsql security definer set search_path = public, net, extensions as $$
declare
  v_day date := (now() at time zone 'Europe/Rome')::date;
  v_secret text;
begin
  insert into public.cl_nudges (day) values (v_day) on conflict (day) do nothing;
  if not found then return false; end if;
  select btrim(value) into v_secret from public.cl_secrets where key = 'push_hook_secret';
  if v_secret is null or v_secret = '' then
    raise warning 'cl_morning_nudge: no push_hook_secret in cl_secrets, nothing sent';
    return false;
  end if;
  perform net.http_post(
    url := 'https://cdgqodtbdhsqkvcgcdlm.supabase.co/functions/v1/push-send',
    body := jsonb_build_object('nudge', 'morning'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 5000
  );
  return true;
end $$;
revoke all on function public.cl_morning_nudge() from public, anon, authenticated;
grant execute on function public.cl_morning_nudge() to service_role;
