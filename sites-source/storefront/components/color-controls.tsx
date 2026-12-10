'use client';
import {hex} from '@/lib/featured';
import {readStudio,safeMedia} from '@/lib/drop-studio';

/* Supabase product photos are already sized and served by Storage. */
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { colorImageUrl, type ProductColor } from '@/lib/colors';
import { useRackSession } from './rack-session';

function SwatchShape({shape}: {shape?:ProductColor['shape']}) {
  if(shape==='crescent') return <svg className="solid-crescent" viewBox="0 0 20 20" aria-hidden="true">
    <path fill="currentColor" d="M12.4 1.6a8.6 8.6 0 1 0 6 12.7A8.1 8.1 0 0 1 12.4 1.6Z"/>
  </svg>;
  const shapes={star:'10,1 12.6,7 19,7.5 14,12 15.7,18.5 10,15 4.3,18.5 6,12 1,7.5 7.4,7',diamond:'10,1 19,10 10,19 1,10',triangle:'10,1 19,18 1,18',square:'2,2 18,2 18,18 2,18'};
  return <svg className="solid-crescent" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
   {shape==='circle'?<circle cx="10" cy="10" r="8.5"/>:<polygon points={shapes[shape??'star']}/>}
  </svg>;
}

export function ColorChooser({ slug, name, options, color, select }: {
  slug: string;
  name: string;
  options: ProductColor[];
  color?: ProductColor;
  select: (slug: string) => void;
}) {
  const { cart, catalog } = useRackSession();
  const {swatches,swatchShades}=readStudio(catalog?.drop.theme);
  if (!color) return null;
  const variantLabel = catalog?.drop.theme['variant-label-'+slug]?.trim();
  const label = variantLabel || (options.some(option => option.shape && option.shape !== 'star') ? 'Style' : 'Color');
  const availability=(option:ProductColor)=>option.stock_quantity==null?'Stock confirmed after request':option.stock_quantity===0?'Sold out':option.stock_quantity+' left';
  return <fieldset className="color-chooser" aria-label={`${name} ${label.toLowerCase()}`}>
    {options.map(option => {
      const count = cart.find(line => line.slug === slug && line.color.slug === option.slug)?.quantity ?? 0;
      const icon=safeMedia(swatches?.[slug+':'+option.slug]);
      return <button type="button" key={option.slug}
        style={{ '--swatch': hex(swatchShades?.[slug+':'+option.slug])??option.swatch_hex } as CSSProperties}
        aria-label={[option.name,availability(option),count?count+' in cart':''].filter(Boolean).join(', ')} title={option.name+' · '+availability(option)} aria-pressed={option.slug === color.slug}
        onClick={() => select(option.slug)}>
        {icon?<img className="variant-preview-icon" src={icon} alt=""/>:<SwatchShape shape={option.shape}/>} {count > 0 && <span className="swatch-count" aria-hidden="true">{count}</span>}
      </button>;
    })}
    <span className="color-caption">{label}: {color.name} · {availability(color)}</span>
  </fieldset>;
}

export function ColorArt({ type, color, decorative = false }: {
  type: string; color?: ProductColor; decorative?: boolean;
}) {
  const path = color?.image_path;
  const [failed, setFailed] = useState<string>();
  if (path && failed !== path) {
    return <img className="color-photo" src={colorImageUrl(path)} draggable={false}
      onError={() => setFailed(path)}
      alt={decorative ? '' : (color.image_alt || `${color.name} ${type.toLowerCase()}`)} />;
  }
  if (color?.shape && color.shape !== 'star') {
    return <span className="variant-art" aria-hidden="true" style={{color: color.swatch_hex}}>
      <SwatchShape shape={color.shape}/>
    </span>;
  }
  return <span className={`shape ${type.toLowerCase()}`} aria-hidden="true"
    style={color ? { borderColor: color.swatch_hex } : undefined} />;
}

export function CartControls({ slug, name, color, showQuantity = true }: {
  slug: string; name: string; color?: ProductColor; showQuantity?: boolean;
}) {
  const { cart, changeQuantity, catalog } = useRackSession();
  const [notice, setNotice] = useState<{ x: number; y: number; label: string; id: number }>();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 2300);
    return () => clearTimeout(timer);
  }, [notice]);
  if (catalog?.drop.is_active === false) return null;
  if (!color) return <button type="button" className="save-button" disabled>Add to cart</button>;
  const label = `${name}, ${color.name}`;
  const quantity = cart.find(line => line.slug === slug && line.color.slug === color.slug)?.quantity ?? 0;

  const productLimit=catalog?.products.find(item=>item.slug===slug)?.order_limit;
  const threshold=Number(catalog?.drop.theme['low-stock-threshold']);
  const configuredLimit=Number(catalog?.drop.theme['low-stock-limit']);
  const dropLimit=color.stock_quantity!=null&&color.stock_quantity<threshold&&Number.isInteger(configuredLimit)&&configuredLimit>=1&&configuredLimit<=20?configuredLimit:20;
  const atLimit = quantity >= Math.min(20, color.stock_quantity ?? 20, color.preorder_limit ?? productLimit ?? dropLimit);

  function change(delta: number, event: MouseEvent<HTMLButtonElement>) {
    if (!color) return;
    changeQuantity(slug, color, delta);
    if (delta <= 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? event.clientX : bounds.left + bounds.width / 2;
    const y = event.detail ? event.clientY : bounds.top + bounds.height / 2;
    const pageY = window.scrollY + Math.max(8, y - 48);
    setNotice({ x, y: pageY, label: `${name} (${color.name}) added`, id: performance.now() });
  }

  return <div className="cart-controls">
    {showQuantity && <div className="quantity" role="group" aria-label={`${label} quantity in cart`}>
      <button type="button" disabled={quantity === 0} data-chime="down" aria-label={`Decrease ${label} quantity`} onClick={event => change(-1, event)}>−</button>
      <output aria-label="Quantity">{quantity}</output>
      <button type="button" disabled={atLimit} data-chime="up" aria-label={`Increase ${label} quantity`} onClick={event => change(1, event)}>+</button>
    </div>}
    <button type="button" className="save-button" disabled={atLimit} onClick={event => change(1, event)}>{color.stock_quantity === 0 ? 'Sold out' : '+ Add to cart'}</button>
    <span className="sr-only" role="status">{notice?.label}</span>
    {notice && createPortal(
      <span key={notice.id} className="cart-notice" aria-hidden="true"
        style={{ '--notice-x': `${notice.x}px`, '--notice-y': `${notice.y}px` } as CSSProperties}>
        + {notice.label}
      </span>, document.body)}
  </div>;
}
