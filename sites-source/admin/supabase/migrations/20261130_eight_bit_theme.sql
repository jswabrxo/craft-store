create or replace function public.create_store_drop_with_theme(p_slug text,p_title text,p_layout text) returns void language plpgsql security invoker set search_path='' as $$
begin
 if p_layout is null or p_layout not in ('aero','professional','profile','sari-sari','fiesta','last-trip','8bit') then raise exception 'Choose a storefront theme'; end if;
 perform public.create_store_drop(p_slug,p_title);
 update public.drops set theme=coalesce(theme,'{}'::jsonb)||jsonb_build_object('layout',p_layout)||case when p_layout='8bit' then '{"background":"#e9e1ff","surface":"#fff9e9","accent":"#4d2a83","ink":"#221733","sky":"#bbabf0","button-tone":"#bde98c","rack-tone":"#d4c5fa","shadow-tone":"#322049","hover-tone":"#6b3cb1","detail-tone":"#4d2a83","loading-background":"#e9e1ff","loading-text-color":"#221733","loading-star-color":"#4d2a83","hero-sparkles":"off"}'::jsonb else '{}'::jsonb end where slug=p_slug;
end; $$;
revoke all on function public.create_store_drop_with_theme(text,text,text) from public;
grant execute on function public.create_store_drop_with_theme(text,text,text) to authenticated;
