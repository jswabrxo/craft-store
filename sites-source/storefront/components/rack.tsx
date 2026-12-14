'use client';
import {BRAND,readStudio,shapes,safeMedia,imageFrame,defaultMemeShelf,type Studio} from '@/lib/drop-studio';
import {ExtraProgress} from './extras';
import {onExtrasTab} from '@/lib/cart';
import {DropCommunity} from './drop-community';
import {FeaturedRack,ProductSocial} from './featured-rack';
import {FeaturedCarousel} from './featured-carousel';
import {featuredSettings} from '@/lib/featured';
import {DropMedia,DropResidents,Bato} from './drop-decor';
import {closedDropArt,sceneFor} from '@/lib/theme-art';
import {plainStorefrontText} from '@/lib/storefront-link';
import { LinkedCopy } from './linked-copy';
import {StoreSupport} from './store-support';
import { StoreLoading } from '@/components/store-loading';
import { productPath } from '@/lib/catalog';
import { ProfilePost } from './profile-comments';
import {ShopChime} from './shop-chime';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import Link from 'next/link';

import { peso } from '@/lib/products';
import {ResumeInfo} from './resume-info';
import {rpc} from '@/lib/supabase';
type StockAlert={product_slug:string;variant_slug:string;stock:number;available_for_cart:number};
import { StockBadge } from './stock-badge';
import { CartControls, ColorArt, ColorChooser } from './color-controls';
import { useProductColor, useRackSession } from './rack-session';
import { DemoCheckout } from './demo-checkout';
import { PackagingPreview } from './shopping-help';
import { CartIcon } from './cart-icon';

import { ClickDecoration, FloatingStarBubble, HeroSparkles } from './decorations';
import { RackMotion } from './product-motion';
import RackMenu from './rack-menu';
export default function Rack() {
  const { catalog, extras, phase, cartChanges, acceptChanges, catalogError, loadingDrop, retryCatalog, colors, cart, count, changeQuantity, position: positionRef } = useRackSession();
  const products=catalog?.products??[];
  const drop=catalog?.drop;
  const studio=readStudio(drop?.theme);
  const memeShelf:NonNullable<Studio['memeShelf']>=studio.memeShelf??defaultMemeShelf;
  const [showExtras,setShowExtras]=useState(false);
  const regular=products.filter(p=>!onExtrasTab(p));
  const extraItems=products.filter(p=>onExtrasTab(p)&&!studio.pictureShelves?.[p.shelf]?.enabled).sort((a,b)=>a.price-b.price);
  const extraTitle=drop?.theme['addon-title']?.trim()||'Ikakabit';
  const copy=studio.copy??{};
  const settings=featuredSettings(drop?.theme);
  const featured={...settings,cards:settings.cards.filter(card=>!card.product||products.some(p=>p.slug===card.product))};
  const carousel=<FeaturedCarousel key={drop?.slug} settings={featured} layout={drop?.theme.layout}
   productHref={slug=>productPath(slug,drop)} collectionHref={slug=>'/?drop='+encodeURIComponent(slug)}/>;
  const available=products.filter(product=>colors?.[product.slug]?.some(color=>color.stock_quantity!==0));
  const cover=studio.media?.cover;
  const banner=!cover?.hidden&&!['x','y','mobileX','mobileY','size','rotation','opacity','layer','message','link'].some(k=>cover&&k in cover)?safeMedia(cover?.image):undefined;
  const sari = drop?.theme.layout === "sari-sari";
  const retro=drop?.theme.layout === "profile";
  const [likes,setLikes]=useState<string[]>([]);
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem('liked-products')||'[]');
      if(Array.isArray(saved))setLikes(saved.filter(x=>typeof x==='string'));
    }catch{}
  },[]);
  function like(id:string){
    const next=likes.includes(id)?likes.filter(x=>x!==id):[...likes,id];
    setLikes(next);
    try{localStorage.setItem('liked-products',JSON.stringify(next));}catch{}
  }
  const [compactTitle, setCompactTitle] = useState(false);
  const cartDialog = useRef<HTMLDialogElement>(null);
  const cartTrigger = useRef<HTMLElement | null>(null);
  const cartCloseTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    window.clearTimeout(cartCloseTimer.current);
    document.documentElement.classList.remove('cart-drawer-open');
  }, []);

  function openCart() {
    const dialog = cartDialog.current;
    if (!dialog || dialog.matches(':modal')) return;
    cartTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.close();
    dialog.showModal();
    dialog.scrollTop = 0;
    document.documentElement.classList.add('cart-drawer-open');
  }

  function closeCart(afterClose?: () => void) {
    const dialog = cartDialog.current;
    if (!dialog?.matches(':modal')) { afterClose?.(); return; }
    if (cartCloseTimer.current !== undefined) return;
    const finish = () => {
      cartCloseTimer.current = undefined;
      dialog.classList.remove('is-closing');
      const scrollY = window.scrollY;
      dialog.close();
      dialog.show();
      if (window.scrollY !== scrollY) window.scrollTo({top:scrollY,behavior:'instant'});
      document.documentElement.classList.remove('cart-drawer-open');
      cartTrigger.current?.focus({preventScroll:true});
      afterClose?.();
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else {
      dialog.classList.add('is-closing');
      cartCloseTimer.current = window.setTimeout(finish, 180);
    }
  }

  const cartItems = cart.flatMap(line => {
    const item = products.find(product => product.slug === line.slug);
    return item ? [{ ...line, item }] : [];
  });

  const [stockAlerts,setStockAlerts]=useState<StockAlert[]>([]);
  const dropSlug=drop?.slug;
  useEffect(()=>{
    if(!dropSlug)return;
    let active=true;
    const refresh=()=>void rpc('rack_cart_capacity',{p_drop:dropSlug}).then(data=>{if(active)setStockAlerts(data??[]);}).catch(()=>{});
    refresh();
    const interval=setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;clearInterval(interval);window.removeEventListener('focus',refresh);};
  },[dropSlug,cart]);
  const needsCheck=(slug:string,variant:string,quantity:number)=>stockAlerts.some(row=>row.product_slug===slug&&row.variant_slug===variant&&quantity>row.available_for_cart);
  async function checkCartCapacity(){
    if(!dropSlug)return false;
    const rows:StockAlert[]=await rpc('rack_cart_capacity',{p_drop:dropSlug});
    setStockAlerts(rows);
    return cartItems.some(line=>rows.some(row=>row.product_slug===line.slug&&row.variant_slug===line.color.slug&&line.quantity>row.available_for_cart));
  }
  const checkedItems=cartItems.filter(line=>needsCheck(line.item.slug,line.color.slug,line.quantity));
  const subtotal = cartItems.reduce((total, line) => total + line.item.price * line.quantity, 0);

  useEffect(() => {
    const label = document.querySelector('.hero .dynamic-title');
    const bar = document.querySelector('.topbar');
    if (!label || !bar) return;
    const observer = new IntersectionObserver(([entry]) => {
      setCompactTitle(entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
    }, { rootMargin: `-${Math.ceil(bar.getBoundingClientRect().bottom)}px 0px 0px` });
    observer.observe(label);
    return () => observer.disconnect();
  }, [dropSlug]);

  useEffect(() => {
    const previous = positionRef.current;
    if (!previous || window.location.href !== previous.url) return;

    if(extraItems.some(p=>p.slug===previous.slug))setShowExtras(true);
    const frame = requestAnimationFrame(() => {
      document.getElementById(previous.focusId ?? `product-link-${previous.slug}`)?.focus({ preventScroll: true });
      window.scrollTo({ top: previous.scrollY, behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [positionRef]);

  function scrollToSection(id: string) {
    if(id==='ikakabit'||id==='collection'||id.startsWith('shelf-')){
      setShowExtras(id==='ikakabit');
      requestAnimationFrame(()=>focusSection(id==='ikakabit'?'collection':id));
      return;
    }
    focusSection(id);
  }

  function focusSection(id:string){
    if (id === 'cart') { openCart(); return; }
    positionRef.current = null;
    const target = document.getElementById(id);
    if (!target) return;
    const hash = `#${id}`;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const top = window.scrollY + target.getBoundingClientRect().top - margin;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    target.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reducedMotion ? 'instant' : 'smooth' });
  }

  function followSection(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    scrollToSection(id);
  }

  function removeCartLines(lines:typeof cart){
    for(const line of lines){
      const row=document.getElementById('cart')?.querySelector<HTMLElement>('[data-line="'+CSS.escape(line.slug+':'+line.color.slug)+'"]');
      removeLine(row,()=>changeQuantity(line.slug,line.color,-line.quantity));
    }
  }

  function removeLine(row: HTMLElement|null|undefined, remove: () => void) {
    if (!row || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      remove();
      return;
    }
    if (row.dataset.removing) return;
    row.dataset.removing = 'true';
    row.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' })
      .finished.then(() => {
        const height = row.getBoundingClientRect().height;
        return row.animate([
          { height: `${height}px` },
          { height: '0px', paddingBlock: 0, borderBottomWidth: 0 },
        ], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished;
      }).then(remove,remove);
  }

  if (!catalog) return <StoreLoading error={catalogError} theme={loadingDrop?.theme} brand={loadingDrop?.title} onRetry={retryCatalog}/>;
  return <main className="mx-auto max-w-3xl" data-scene={sceneFor(drop?.theme.layout)}>
    {drop && phase==='closed' &&
      <ClosedDropNotice key={drop.slug} layout={drop.theme.layout} artwork={drop.theme['closed-drop-image']} navigate={scrollToSection}/>}
    <a className="skip" href="#collection" onClick={event => followSection(event, 'collection')}>Skip to collection</a>
    <nav className="topbar flex items-center justify-between" aria-label="Main"><a href="#cart" aria-haspopup="dialog" aria-controls="cart-drawer" onClick={event => followSection(event, 'cart')}><CartIcon className="nav-cart-icon" /> Cart <span className="count">{count}</span></a><span className={`compact-drop${compactTitle ? ' is-visible' : ''}`} aria-hidden="true"><span className="dynamic-title">{plainStorefrontText(drop?.title??'')}</span></span>
      <div className="rack-tools"><ShopChime hideControl={compactTitle}/><RackMenu onSectionNavigate={scrollToSection} /></div></nav>
    {featured.placement!=='before-shelves'&&carousel}
    <header className="hero text-center drop-hero" data-illustrated={!!banner}>
      {banner&&<div className="theme-landscape" aria-hidden="true"><img src={banner} width={640} height={160} alt="" loading="eager" fetchPriority="high"/></div>}
      {!banner&&<DropMedia item={cover} label="Drop cover"/>}
      {!retro&&<p className="drop-brand"><LinkedCopy text={drop?.brand_name||BRAND}/></p>}
      {!banner&&drop?.theme.layout==='lost-found'&&<div className="scrapbook-sprites" aria-hidden="true">
        <span className="scrapbook-star">★</span>
        <span className="scrapbook-note"><b>FOUND!</b><i>2009</i></span>
        <span className="scrapbook-eye">◉</span>
      </div>}
      {drop?.theme.layout==='8bit'&&<div className="arcade-landscape" aria-hidden="true"><i/><i/></div>}
      {!banner&&drop?.theme.layout==='8bit'&&<div className="arcade-sprites" aria-hidden="true">
        <span>{arcadeSprite(['00100100','00011000','00111100','01111110','11011011','11111111','10100101','00111100'])}</span>
        <span>{arcadeSprite(['00111100','01111110','11011011','11111111','11111111','11111111','11011011','10000001'])}</span>
      </div>}
      {retro && <div className="profile-strip"><strong><LinkedCopy text={drop.brand_name||BRAND}/></strong><nav aria-label="Profile tabs"><a href="#collection" onClick={event=>followSection(event,"collection")}>Top Objects</a><a href="#about" onClick={event=>followSection(event,"about")}>About</a><a href="#cart" aria-haspopup="dialog" aria-controls="cart-drawer" onClick={event=>followSection(event,"cart")}>Cart ({count})</a></nav></div>}
      {sari && !banner && <div className="tindahan-awning" aria-hidden="true"><i/><i/><i/></div>}
      <p className="eyebrow"><LinkedCopy text={drop?.hero_eyebrow??"Loading collection…"}/></p>
      <h1 className="dynamic-title"><span className="hero-title-wrap"><LinkedCopy text={drop?.title??"ODD OBJECTS"}/><HeroSparkles enabled={!sari && drop?.theme["hero-sparkles"]!=="off"} /></span></h1><ClickDecoration theme={drop?.theme} />{!banner && !retro && !sari && <FloatingStarBubble />}
      <div className="drop-label"><LinkedCopy text={drop?.preorder_details}/></div>
      <p className="intro"><LinkedCopy text={drop?.hero_copy}/></p>
      <div id="drop-links">
        <a className="browse" href="#collection" onClick={event => followSection(event, 'collection')}><span aria-hidden="true">↓</span> {copy.browse||"Browse "+plainStorefrontText(drop?.title??"collection")}</a>
        {!retro&&<a className="browse about-link" href="#about" onClick={event => followSection(event, 'about')}><span aria-hidden="true">↓</span> About</a>}
        {available.length>0&&<button className="browse" type="button" onClick={()=>{location.href=productPath(available[Math.floor(Math.random()*available.length)].slug,drop);}}>{copy.random||'Bahala Na Si Batman'}</button>}
      </div>
      {drop?.sample_notice?.trim()&&<p className="sample"><LinkedCopy text={drop.sample_notice}/></p>}
      <DropResidents key={drop?.slug} studio={studio}/>
    </header>
    {featured.placement==='before-shelves'&&carousel}
    <FeaturedRack key={drop?.slug} likes={likes}/>
    <div className="rack" id="collection" tabIndex={-1}>
      <RackMotion productKey={products.map(p=>p.slug).join(",")} />{catalogError&&<p role="status">{catalogError}</p>}
      <div className="rack-heading flex justify-between items-center"><h2><LinkedCopy text={drop?.theme["rack-heading"]?.trim() || drop?.title}/></h2><span className="mono">{String(showExtras?extraItems.length:regular.length).padStart(2,'0')} OBJECTS</span></div>
      <nav className="rack-tabs" aria-label="Browse products">
        <button type="button" aria-pressed={!showExtras} onClick={()=>setShowExtras(false)}>Main shelves</button>
        <button type="button" aria-pressed={showExtras} onClick={()=>setShowExtras(true)}>{extraTitle}</button>
      </nav>
      <section className="shelf drop-shelf extras-shelf" hidden={!showExtras} aria-label={extraTitle}>
        <ExtraProgress/>
        {!extraItems.length&&<p>{!catalog?'Loading…':extras?.stocked&&!extras.open?'Meet the requirement above to see the available extras.':'No extras listed for this drop yet.'}</p>}
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {extraItems.map(item=><RackCard key={item.slug} item={item} liked={likes.includes(item.slug)} toggle={()=>like(item.slug)}/>)}
        </div>
      </section>
      <div hidden={showExtras} className="main-shelves">
      {(catalog?.shelves??[]).filter(s=>regular.some(p=>p.shelf===s.shelf_code)||studio.pictureShelves?.[s.shelf_code]?.enabled).map(shelf=>[shelf.shelf_code,shelf.title,regular.filter(p=>p.shelf===shelf.shelf_code)] as const).map(([number, title, items]) => <section className="shelf drop-shelf" style={studio.media?.shelf?.hidden||!safeMedia(studio.media?.shelf?.image)?undefined:{backgroundImage:'url('+JSON.stringify(safeMedia(studio.media?.shelf?.image))+')'}} key={number as string} aria-labelledby={`shelf-${number}`}>
        <h3 id={`shelf-${number}`} tabIndex={-1}>{shapes[studio.shapes?.[number as string]??'']&&<span className="shelf-shape" aria-hidden="true">{shapes[studio.shapes![number as string]]}</span>}{title as string}</h3>
        {studio.pictureShelves?.[number]?.enabled&&safeMedia(studio.pictureShelves[number].image)?
          <img src={studio.pictureShelves[number].image} alt={studio.pictureShelves[number].alt||title} className="picture-shelf"/>:
        <div className="grid grid-cols-2 gap-3 sm:gap-6">
          {(items as import('@/lib/catalog').Product[]).map(item => <RackCard key={item.slug} item={item} liked={likes.includes(item.slug)} toggle={()=>like(item.slug)}/>)}
        </div>}
        <div className="shelf-edge" aria-hidden="true" />
      </section>)}
      {!memeShelf.hidden&&(safeMedia(memeShelf.image)||memeShelf.caption?.trim())&&
        <section className="shelf drop-shelf meme-shelf" aria-labelledby="meme-shelf-title">
          <h3 id="meme-shelf-title">{memeShelf.title?.trim()||'Mga Ewan'}</h3>
          <figure>
            {safeMedia(memeShelf.image)?<img src={safeMedia(memeShelf.image)} alt={memeShelf.alt??''} loading="lazy" decoding="async" style={imageFrame(memeShelf)}/>:<span className="meme-rock bato-rock" aria-hidden="true"><i/><i/><b/></span>}
            {memeShelf.caption?.trim()&&<figcaption>{memeShelf.caption}</figcaption>}
          </figure>
          <div className="shelf-edge" aria-hidden="true"/>
        </section>}
      </div>
      <dialog ref={cartDialog} open id="cart-drawer" className="cart-shell" aria-labelledby="cart-title"
        onCancel={event=>{event.preventDefault();closeCart();}}
        onClick={event=>{
          if(event.target!==event.currentTarget)return;
          const bounds=event.currentTarget.getBoundingClientRect();
          if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)closeCart();
        }}>
      <section className="shelf wishlist" id="cart" tabIndex={-1} aria-labelledby="cart-title">
        <h3 id="cart-title">{copy.cart||'Your cart'} <span className="count">{count}</span></h3>
        <button type="button" className="drawer-close cart-drawer-close" onClick={()=>closeCart()}>Close cart</button>
        <DemoCheckout onSupportNavigate={closeCart} checkCartCapacity={checkCartCapacity} clearPurchasedCart={lines=>removeCartLines(lines)}
          removeStockChecks={checkedItems.length?()=>removeCartLines(checkedItems):undefined} total={phase!=='open' ? 0 : subtotal}>
          <CartIcon className="tray-cart-icon" />
          {cartItems.length === 0 ? <div><p>{copy['empty-cart']||'Your cart is empty.'}</p></div> :
            <ul>{cartItems.map(({ item, color, quantity }) => (
              <li className="cart-line" data-line={item.slug+':'+color.slug} data-stock-check={needsCheck(item.slug,color.slug,quantity)} key={`${item.slug}:${color.slug}`}>
                <div className="cart-thumb"><ColorArt type={item.type} color={color} decorative /></div>
                <div className="cart-line-info"><strong>{item.name}</strong>{item.is_sample&&<small className="sample-label">Preview sample</small>}
                  <span><i aria-hidden="true" style={{ color: color.swatch_hex }}>★</i> {color.name} · ×{quantity}</span>
                </div>
                <div className="cart-line-price"><strong>{peso(item.price * quantity)}</strong>{needsCheck(item.slug,color.slug,quantity)&&<ResumeInfo label="Stock check" message="Availability may need confirmation for this variant."/>}</div>
                <button type="button" aria-label={`Remove ${item.name}, ${color.name}`}
                  onClick={event => removeLine(event.currentTarget.closest('li'), () => changeQuantity(item.slug, color, -quantity))}><span className="button-icon" aria-hidden="true">×</span>Remove</button>
              </li>
            ))}</ul>}
        <ExtraProgress cartLink={()=>closeCart(()=>scrollToSection('ikakabit'))}/>
        {cartChanges.length>0&&<div className="cart-updates" role="status">
          <strong>Your cart changed</strong>
          {cartChanges.map((text,index)=><p key={index}>{text}</p>)}
          <button type="button" onClick={acceptChanges}>{cart.length?'Accept changes':'Got it'}</button>
        </div>}
        {cartItems.length > 0 && <>
          <PackagingPreview/>
          <p className="cart-total">Subtotal <strong>{peso(subtotal)}</strong></p>
        </>}
         {phase!=='open' && <p role="status">{phase==='upcoming'?'Preorders haven’t opened yet.':'Preorders are closed.'}</p>}
        </DemoCheckout>
        <div className="shelf-edge" aria-hidden="true" />
      </section>
      </dialog>
    </div>
    <section className="about-panel" id="about" tabIndex={-1} aria-label="About the shop">
      {retro ? <>
        <ProfilePost key={drop?.slug} dropSlug={drop?.slug??'profile'} author={drop?.brand_name??'ODD OBJECTS'} body={drop?.about_copy} image={profileImage(drop?.theme['profile-image'])}/>
      </> : <>
        <h2 id="about-title" className="dynamic-title">About <LinkedCopy text={drop?.brand_name||BRAND}/></h2>
        <p><LinkedCopy text={drop?.about_copy}/></p>
      </>}
      <Bato key={'bato-'+drop?.slug} studio={studio} layout={drop?.theme.layout}/>

      {drop&&<DropCommunity key={'community-'+drop.slug} slug={drop.slug} studio={studio}/>}


    </section>
    <StoreSupport instagram={drop?.theme["instagram-handle"]}/>
  </main>;
}

function arcadeSprite(rows: string[]) {
  return <svg viewBox="0 0 8 8" width={32} height={32} shapeRendering="crispEdges" fill="currentColor">
    {rows.map((row,y)=>Array.from(row,(pixel,x)=>pixel==='1'&&<rect key={x+8*y} x={x} y={y} width={1} height={1}/>))}
  </svg>;
}

function ClosedDropNotice({layout,artwork,navigate}:{layout?:string;artwork?:string;navigate:(section:string)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    if(location.hash && location.hash!=='#top')return;
    const panel=dialog.current;
    if(panel && !panel.open)panel.showModal();
    return ()=>panel?.close();
  },[]);
  const style=layout==='lost-found'?'scrapbook':layout==='8bit'?'arcade':layout==='profile'?'jejemon':layout==='last-trip'||layout==='aero'?'retro':'clear';
  const headline=style==='scrapbook'?'Back after recess.':style==='jejemon'?'oFfLiNe nA p0 :’) See u sa next drop.':(style==='retro'||style==='arcade')?'Session ended. Next drop loading…':'This drop is closed. You can still browse the archive or check your order.';
  const image=closedDropArt(artwork);
  function go(section:string){
    dialog.current?.close();
    navigate(section);
  }
  return <dialog ref={dialog} className="closed-drop-notice" data-style={style} aria-labelledby="closed-drop-heading">
    <h2 id="closed-drop-heading">{headline}</h2>
    {image && <img className="closed-drop-image" src={image} alt=""/>}
    {style!=='clear'&&<p>Preorders are closed. You can still browse or check your order.</p>}
    <div className="closed-drop-actions">
      <button type="button" className="browse" onClick={()=>go('collection')}>Browse drop</button>
      <button type="button" className="browse" onClick={()=>go('cart')}>Check my order</button>
    </div>
  </dialog>;
}

function profileImage(value?: string) {
  const path = value?.trim();
  return path && /^(https:\/\/|\/(?!\/))/.test(path) ? path : '/images/profile-brand.webp';
}

function RackCard({ item,liked,toggle }: { liked:boolean;toggle:()=>void; item: import('@/lib/catalog').Product }) {
  const { options, color, select } = useProductColor(item.slug);
  const { position: positionRef, catalog } = useRackSession();
  const retro = catalog?.drop.theme.layout === "profile";
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const preview = previewIndex === null ? color : (options[previewIndex] ?? color);
  const previewing = previewIndex !== null;
  const colorCount = options.length;

  useEffect(() => {
    if (!previewing || colorCount < 2) return;
    const timer = window.setInterval(() => {
      setPreviewIndex(current => current === null ? null : (current + 1) % colorCount);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [previewing, colorCount]);

  const href = productPath(item.slug, catalog?.drop);
  const linkId = `product-link-${item.slug}`;
  const imageId = `product-image-${item.slug}`;

  function rememberPosition(focusId: string) {
    positionRef.current = { slug: item.slug, scrollY: window.scrollY, url: window.location.href, focusId };
  }

  const nameplate = <div className="nameplate">
      <Link id={linkId} href={href} onNavigate={() => rememberPosition(linkId)}>{item.name}</Link>{item.featured&&<span className="featured-star"><ResumeInfo label="Featured item" message="This item is featured."/></span>}
      <span>{peso(item.price)}</span>
      {item.is_sample&&<small className="sample-label">Preview sample</small>}
    </div>;

  return <article className="rack-post" onPointerEnter={event => {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches || colorCount < 2) return;
    setPreviewIndex(Math.max(0, options.findIndex(option => option.slug === color?.slug)));
  }} onPointerLeave={() => setPreviewIndex(null)}>
    <div className={retro ? "profile-product-frame" : "contents"}>
    {retro && nameplate}
    <div className="rack-visual" style={{"--cage-swatch":preview?.swatch_hex} as CSSProperties}>
      <span className="object-id mono">{item.object_code??item.slug}</span>
      <StockBadge color={preview} />
      <div className="product-visual">
        <Link className="image-box image-button" id={imageId} href={href}
          aria-label={`View ${item.name}`} onNavigate={() => rememberPosition(imageId)}>
          <div className="rack-color-slide is-preview" key={preview?.slug}>
            <ColorArt type={item.type} color={preview} decorative />
          </div>
        </Link>
      </div>
      <div className="rack-colors"><ColorChooser slug={item.slug} name={item.name} options={options} color={preview} select={slug => { setPreviewIndex(null); select(slug); }} /></div>
    </div>
    </div>
    {!retro && nameplate}
    {retro&&<ProductSocial name={item.name} href={href} liked={liked} toggle={toggle}/>}
    <CartControls slug={item.slug} name={item.name} color={color} />
  </article>;
}
