alter table public.store_checkout_samples add column transfer_method text, add column transfer_reference text;
create function public.report_checkout_sample_reference(p_code uuid,p_amount integer,p_method text,p_reference text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if coalesce(p_method,'') not in ('gcash','maribank') or length(trim(coalesce(p_reference,''))) not between 6 and 64 then
   raise exception 'Choose the QR provider and enter its transaction reference.';
 end if;
 perform public.report_checkout_sample(p_code,p_amount);
 update public.store_checkout_samples s set transfer_method=p_method,transfer_reference=trim(p_reference)
 where code=p_code returning to_jsonb(s) into result;
 return result;
end $$;
revoke all on function public.report_checkout_sample_reference(uuid,integer,text,text) from public;
grant execute on function public.report_checkout_sample_reference(uuid,integer,text,text) to anon,authenticated;
