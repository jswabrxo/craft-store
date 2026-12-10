create table if not exists public.store_drop_visits (
  drop_slug text not null references public.drops(slug) on delete cascade,
  visit_day date not null,
  browser_id uuid not null,
  primary key (drop_slug, visit_day, browser_id)
);
create table if not exists public.store_drop_votes (
  drop_slug text not null references public.drops(slug) on delete cascade,
  poll_id uuid not null,
  browser_id uuid not null,
  option_id uuid not null,
  primary key (drop_slug, poll_id, browser_id)
);
alter table public.store_drop_visits enable row level security;
alter table public.store_drop_votes enable row level security;
revoke all on public.store_drop_visits,public.store_drop_votes from anon,authenticated;

create or replace function public.record_store_visit(p_drop text,p_browser uuid)
returns bigint language plpgsql security definer set search_path='' as $$
begin
  if p_browser is null or not exists(select 1 from public.drops where slug=p_drop and is_published) then
    return 0;
  end if;
  insert into public.store_drop_visits values (p_drop,(now() at time zone 'Asia/Manila')::date,p_browser)
  on conflict do nothing;
  return (select count(*) from public.store_drop_visits where drop_slug=p_drop);
end $$;

create or replace function public.store_poll_results(p_drop text,p_poll uuid,p_browser uuid,p_option uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare configured jsonb; totals jsonb; chosen uuid;
begin
  select (theme->>'drop-studio')::jsonb->'poll' into configured
  from public.drops where slug=p_drop and is_published;
  if configured is null or configured->>'id' is distinct from p_poll::text
     or p_browser is null then return '{}'::jsonb; end if;
  if p_option is not null then
    if not exists(select 1 from jsonb_array_elements(configured->'options') entry
      where entry->>'id'=p_option::text and length(trim(entry->>'label'))>0) then
      raise exception 'Unknown poll option';
    end if;
    insert into public.store_drop_votes values (p_drop,p_poll,p_browser,p_option)
    on conflict (drop_slug,poll_id,browser_id) do update set option_id=excluded.option_id;
  end if;
  select option_id into chosen from public.store_drop_votes
  where drop_slug=p_drop and poll_id=p_poll and browser_id=p_browser;
  select coalesce(jsonb_object_agg(option_id,amount),'{}'::jsonb) into totals
  from (select option_id,count(*) as amount from public.store_drop_votes
        where drop_slug=p_drop and poll_id=p_poll group by option_id) as counts;
  return jsonb_build_object('totals',totals,'selected',chosen);
end $$;
revoke all on function public.record_store_visit(text,uuid),public.store_poll_results(text,uuid,uuid,uuid) from public;
grant execute on function public.record_store_visit(text,uuid),public.store_poll_results(text,uuid,uuid,uuid) to anon,authenticated;
