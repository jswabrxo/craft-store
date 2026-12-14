'use client';

import { LinkedCopy } from './linked-copy';
import {ShopChime} from './shop-chime';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useRackSession, useProductColor } from './rack-session';
import { CartControls, ColorChooser } from './color-controls';
import { ProductGallery } from './product-gallery';
import { RestockForm } from './restock-form';
import { SizeHelper,MatchingPieces } from './shopping-help';
import { peso } from '@/lib/products';

export function ProductDetails({ slug, name: fallbackName, type: fallbackType, price: fallbackPrice }: {
  slug: string; name: string; type: string; price: number;
}) {
  const {catalog, count, extras, position:positionRef}=useRackSession();
  const mounted=useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const item=catalog?.products.find(p=>p.slug===slug);
  const name=item?.name??fallbackName,type=item?.type??fallbackType,price=item?.price??fallbackPrice;
  const { options, color, select } = useProductColor(slug);

  return <>
    <ShopChime hideControl/>
    <div className="detail-colors"><ColorChooser slug={slug} name={name} options={options} color={color} select={select} /></div>
    <ProductGallery key={color?.slug} type={type} color={color} />
    <div className="product-heading"><h1 className="product-name">{name}</h1><p>{peso(price)}</p></div>
    {item?.is_sample&&<p className="sample-label">Preview sample · Try it in your cart. Unavailable for orders.</p>}
    <p><LinkedCopy text={item?.description}/></p>
    <p><LinkedCopy text={item?.materials}/></p>{item?.sizing && <p className="product-sizing"><LinkedCopy text={item.sizing}/></p>}
    {type.toLowerCase()==='bracelet'&&<SizeHelper sizing={item?.sizing}/>}
    <div className="product-cart">
      {color && item && catalog?.drop.is_active && <RestockForm key={color.slug} product={slug} color={color.slug} />}
    </div>
    <MatchingPieces slug={slug} type={type}/>
    <div className="product-dock-space" aria-hidden="true"/>
    {mounted && item && catalog?.drop.is_active && createPortal(
      <nav className="product-dock" aria-label="Product purchase actions">
        <CartControls slug={slug} name={name} color={color} showQuantity={false}/>
        {count > 0 && !extras?.blocked
          ? <Link className="product-dock-checkout" href="/?checkout=1#cart" onNavigate={()=>{positionRef.current=null;}}>Checkout</Link>
          : <button className="product-dock-checkout" type="button" disabled>{extras?.blocked?"Minimum not met":"Checkout"}</button>}
      </nav>,
      document.body
    )}
  </>;
}


const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
