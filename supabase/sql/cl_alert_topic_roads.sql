-- ============================================================
--  The road alerts (2.12): road-closed / road-open go to the "weather"
--  switch, renamed on the site "Wind, avalanches and roads".
--  The function as it was, with one line added; the grants as they were
--  (the default: any role may call it).
-- ============================================================
CREATE OR REPLACE FUNCTION public.cl_alert_topic(a alerts)
 RETURNS cl_push_topic
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
           when a.auto_key is null            then 'community'
           when a.auto_key like 'zermatt%'    then 'zermatt'
           when a.auto_key like 'lifts%'      then 'lifts'
           when a.auto_key like 'wind%'       then 'weather'
           when a.auto_key like 'avalanche%'  then 'weather'
           when a.auto_key like 'road%'       then 'weather'
           when a.auto_key like 'fresh-snow%' then 'snow'
           when a.auto_key like 'great-day%'  then 'snow'
           else 'community'
         end::public.cl_push_topic;
$function$;

revoke all on function public.cl_alert_topic(alerts) from public;
grant execute on function public.cl_alert_topic(alerts) to anon, authenticated, service_role;
