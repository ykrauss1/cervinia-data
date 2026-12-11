-- ─────────────────────────────────────────────────────────────────────────
-- The trip lists on time (Yossi, 11.12): a reader enters the dates of the
-- trip, and each list - two months before, a month, a week, two days, the
-- day of travel, the first ski day, the evening before flying home - comes
-- to his phone as a notification when it is due.
--
-- The server keeps only which device, which list and when. Never any text:
-- push-send words each message itself from a fixed set, so nobody holding a
-- device's address can use this to send it anything else.
--
-- The scraper calls cl_trip_tick() on every run (every half hour). When
-- something is due it rings push-send with {trip:"due"}, which takes the due
-- rows through cl_trip_due() - marking them sent in the same statement, so a
-- second run can never send one twice.
--
-- Run the whole block at once. The revokes are part of it: in this project
-- new objects are born granted to anon, so a create without a revoke beside
-- it is a hole.
-- ─────────────────────────────────────────────────────────────────────────

create table if not exists public.cl_trip_reminders (
  endpoint text        not null,
  k        text        not null,
  due_at   timestamptz not null,
  sent_at  timestamptz,
  primary key (endpoint, k)
);
create index if not exists cl_trip_reminders_due on public.cl_trip_reminders (due_at) where sent_at is null;
alter table public.cl_trip_reminders enable row level security;
revoke all on table public.cl_trip_reminders from public, anon, authenticated;
grant all on table public.cl_trip_reminders to service_role;

-- From the browser: replace this device's reminders with the given ones.
-- Besides the lists, each booking with free cancellation (up to twelve)
-- has two: three days before the deadline (a) and the day before (b),
-- for lodging (h) or a car (c).
-- p_items: [{"k":"b7","due":"2027-01-03T06:30:00Z"}, ...]; an empty list
-- clears them. Only known keys, only the future, at most a year and a bit
-- ahead, and only for a device that is really subscribed. Returns how many
-- were kept, or -1 for an unknown device.
create or replace function public.cl_trip_reminders_set(p_endpoint text, p_items jsonb)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  n  integer := 0;
  it jsonb;
  t  timestamptz;
begin
  if p_endpoint is null or not exists (select 1 from push_subs where endpoint = p_endpoint) then
    return -1;
  end if;
  delete from cl_trip_reminders where endpoint = p_endpoint;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then return 0; end if;
  for it in select value from jsonb_array_elements(p_items) limit 40 loop
    -- the trip's lists, and the free-cancellation reminders: c<slot><a|b><h|c>
    continue when not (coalesce(it->>'k', '') in ('b60', 'b30', 'b7', 'b2', 'arr', 'ski1', 'leave')
                       or coalesce(it->>'k', '') ~ '^c([1-9]|1[0-2])[ab][hc]$');
    begin
      t := (it->>'due')::timestamptz;
    exception when others then
      continue;
    end;
    continue when t is null or t <= now() or t > now() + interval '400 days';
    insert into cl_trip_reminders (endpoint, k, due_at) values (p_endpoint, it->>'k', t)
      on conflict (endpoint, k) do update set due_at = excluded.due_at, sent_at = null;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.cl_trip_reminders_set(text, jsonb) from public;
grant execute on function public.cl_trip_reminders_set(text, jsonb) to anon, authenticated;

-- For push-send only: what is due now, marked sent as it is read. One that
-- was missed by more than twelve hours is not sent late; it would arrive
-- out of order.
create or replace function public.cl_trip_due()
returns table (endpoint text, p256dh text, auth text, lang text, k text)
language sql security definer set search_path = public as $$
  with d as (
    update cl_trip_reminders r set sent_at = now()
    where r.sent_at is null and r.due_at <= now() and r.due_at > now() - interval '12 hours'
    returning r.endpoint, r.k
  )
  select s.endpoint, s.p256dh, s.auth, coalesce(s.lang, 'he'), d.k
  from d join push_subs s on s.endpoint = d.endpoint;
$$;
revoke all on function public.cl_trip_due() from public, anon, authenticated;
grant execute on function public.cl_trip_due() to service_role;

-- From the scraper: ring push-send when something is due. Also clears out
-- reminders a month old, and those of devices that are no longer subscribed.
create or replace function public.cl_trip_tick()
returns integer
language plpgsql security definer set search_path = public, net, extensions as $$
declare
  v_n integer;
  v_secret text;
begin
  delete from cl_trip_reminders r
  where r.due_at < now() - interval '30 days'
     or not exists (select 1 from push_subs s where s.endpoint = r.endpoint);
  select count(*) into v_n from cl_trip_reminders
  where sent_at is null and due_at <= now() and due_at > now() - interval '12 hours';
  if v_n = 0 then return 0; end if;
  select btrim(value) into v_secret from cl_secrets where key = 'push_hook_secret';
  if v_secret is null or v_secret = '' then
    raise warning 'cl_trip_tick: no push_hook_secret in cl_secrets, nothing sent';
    return 0;
  end if;
  perform net.http_post(
    url := 'https://cdgqodtbdhsqkvcgcdlm.supabase.co/functions/v1/push-send',
    body := jsonb_build_object('trip', 'due'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 5000
  );
  return v_n;
end $$;
revoke all on function public.cl_trip_tick() from public, anon, authenticated;
grant execute on function public.cl_trip_tick() to service_role;
