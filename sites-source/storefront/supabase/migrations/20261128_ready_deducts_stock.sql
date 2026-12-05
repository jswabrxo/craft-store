create or replace function public.deduct_fulfilled_order_stock() returns trigger language plpgsql set search_path='' as $$
declare item record;
begin
 if old.stock_deducted then new.stock_deducted:=true; return new; end if;
 if new.order_status not in ('ready','shipped','completed') then return new; end if;
 for item in select line->>'slug' as slug,line->>'color' as color,sum((line->>'quantity')::int) qty from jsonb_array_elements(new.items) line group by 1,2 order by 1,2 loop
   if (select count(*) from public.product_colors c where c.product_slug=item.slug and c.name=item.color)>1 then
     raise exception 'This order has an ambiguous variation. Check its inventory before updating fulfillment.';
   end if;
   update public.product_colors c set stock_quantity=greatest(0,c.stock_quantity-item.qty)::integer
   where c.product_slug=item.slug and c.name=item.color and c.stock_quantity is not null;
 end loop;
 new.stock_deducted:=true;
 return new;
end $$;
