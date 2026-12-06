'use client';

import { packagingCaptions } from '@/lib/packaging-captions';

import { LinkedCopy } from './linked-copy';
import { productPath } from '@/lib/catalog';
import Link from 'next/link';
import {useState,type CSSProperties} from 'react';
import {useRackSession} from './rack-session';
import {type ProductColor} from '@/lib/colors';
import {CartControls,ColorChooser,ColorArt} from './color-controls';
import { PackagingGallery } from './packaging-gallery';
import { ProductGallery } from './product-gallery';
import {peso} from '@/lib/products';

export function SizeHelper({sizing}:{sizing?:string}) {
  const [wrist,setWrist]=useState('');
  const [fit,setFit]=useState('regular');
  const measurement=Number(wrist);
  const valid=wrist!==''&&measurement>=8&&measurement<=35;
  const allowance=fit==='snug'?1:fit==='loose'?2:1.5;
  return <details className="shopping-help">
    <summary>Find your bracelet fit</summary>
    <div className="shopping-help-body">
      <ol className="fit-instructions"><li>Wrap a strip of paper or string around your wrist without tightening it.</li><li>Mark where it meets, then measure the length against a ruler.</li></ol>
      <div className="fit-fields">
        <label>Wrist circumference (cm)<input type="number" min="8" max="35" step=".1" inputMode="decimal" value={wrist} onChange={e=>setWrist(e.target.value)}/></label>
        <label>Preferred fit<select value={fit} onChange={e=>setFit(e.target.value)}><option value="snug">Snug</option><option value="regular">Regular</option><option value="loose">Loose</option></select></label>
      </div>
      <p role="status">{valid?'Suggested bracelet length: '+(measurement+allowance).toFixed(1)+' cm ('+allowance+' cm allowance).':wrist?'Enter a wrist measurement between 8 and 35 cm.':'Enter your measurement to estimate a comfortable length.'}</p>
      {sizing&&<p><strong>This piece</strong> · <LinkedCopy text={sizing}/></p>}
      <small>This is a fit estimate. Check the piece’s listed size before ordering. This guide doesn’t change your order size.</small>
    </div>
  </details>;
}

export function MatchingPieces({slug,type}:{slug:string;type:string}) {
  const {catalog,colors}=useRackSession();
  const candidates=(catalog?.products??[]).filter(item=>item.slug!==slug&&
    (type.toLowerCase()==='bracelet'?item.type.toLowerCase()==='keychain':item.type.toLowerCase()==='bracelet'))
    .map(item=>({item,options:(colors?.[item.slug]??[]).filter(c=>c.image_path)}))
    .filter(pair=>pair.options.length>0).slice(0,2);
  if(!candidates.length)return null;
  return <section className="shopping-help matching-section" aria-label="Matching pieces">
    <h2>{type.toLowerCase()==='bracelet'?'Clip on a matching piece':'Wear it with a bracelet'}</h2>
    <p>Pick an option to build your own pair.</p>
    <div className="matching-grid">{candidates.map(({item,options})=><MatchCard key={item.slug} item={item} options={options}/>)}</div>
  </section>;
}

function MatchCard({item,options}:{item:{slug:string;name:string;price:number;type:string};options:ProductColor[]}) {
  const {catalog}=useRackSession();
  const [chosen,setChosen]=useState('');
  const color=options.find(c=>c.slug===chosen)??options[0];
  return <article className="matching-card">
    <div className="rack-visual" style={{'--cage-swatch':color.swatch_hex} as CSSProperties}>
      <div className="product-visual">
        <Link className="image-box image-button" href={productPath(item.slug, catalog?.drop)} aria-label={'View '+item.name}>
          <div className="rack-color-slide is-preview"><ColorArt type={item.type} color={color} decorative/></div>
        </Link>
      </div>
      <div className="rack-colors"><ColorChooser slug={item.slug} name={item.name} options={options} color={color} select={setChosen}/></div>
    </div>
    <div className="nameplate"><Link href={productPath(item.slug, catalog?.drop)}>{item.name}</Link><span>{peso(item.price)}</span></div>
    <CartControls slug={item.slug} name={item.name} color={color}/>
  </article>;
}

export function PackagingPreview() {
  const {cart,catalog,colors}=useRackSession();
  const [selected,setSelected]=useState('');
  const [packagingOpen,setPackagingOpen]=useState(false);
  const products=cart.flatMap(line=>{
    const item=catalog?.products.find(product=>product.slug===line.slug);
    return item ? [{
      item,
      color: colors?.[line.slug]?.find(color=>color.slug===line.color.slug) ?? line.color,
      key: JSON.stringify([line.slug,line.color.slug]),
    }] : [];
  });
  const preview=products.find(product=>product.key===selected) ?? products[0];
  const theme=catalog?.drop.theme;
  const photos=[...new Set((theme?.['packaging-photos']??'').split('\n').filter(Boolean))].slice(0,4);
  const confirmed=theme?.['packaging-confirmed']==='on';
  const items=(theme?.['packaging-items']||'Protective pouch\nCare card\nOuter mailer').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,8);
  if(theme?.['packaging-visible']==='off')return null;
  return <details className="shopping-help packaging-disclosure" onToggle={event=>setPackagingOpen(event.currentTarget.open)}>
    <summary>Packaging preview</summary>
    <div className="shopping-help-body">
      <p>{confirmed?'Your parcel includes':'Proposed packaging set'}</p>
      {photos.length>0?(packagingOpen&&<PackagingGallery photos={photos} captions={packagingCaptions(theme?.['packaging-captions'])}/>):preview&&<div className="checkout-product-gallery">
        {products.length>1&&<label>Product preview
          <select value={preview.key} onChange={event=>setSelected(event.target.value)}>
            {products.map(({item,color,key})=><option key={key} value={key}>{item.name} · {color.name}</option>)}
          </select>
        </label>}
        <ProductGallery key={preview.key} color={preview.color} type={preview.item.type} autoplay={false} showStock={false} showSinglePreview/>
      </div>}
      <ul>{items.map((item,index)=><li key={index}>{item}</li>)}</ul>
      {theme?.['packaging-note']&&<p><LinkedCopy text={theme['packaging-note']}/></p>}
    </div>
  </details>;
}
