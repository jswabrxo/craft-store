'use client';
import {nightPalette} from '@/lib/night';
import {BRAND,brownoutPreset,readStudio,safeMedia} from '@/lib/drop-studio';
import {themeBackground} from '@/lib/theme-backgrounds';

import {plainStorefrontText} from '@/lib/storefront-link';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { parseGoogleFont, googleFontUrl, fontSuggestions } from '@/lib/theme-fonts';
import { loadCatalog, type Drop } from '@/lib/catalog';
import { loadColors, placeholderColors, type ProductColor } from '@/lib/colors';

import {extraProgress,changeLine,reconcileCart,salePhase,type CartLine,type Snapshot,type Catalog} from '@/lib/cart';

type RackPosition = { slug: string; scrollY: number; url: string; focusId?: string };
type RackSession = {
  extras:ReturnType<typeof extraProgress>|null;
  night:boolean; setNight:(value:boolean)=>void;
  catalog: Catalog|null;
  phase: ReturnType<typeof salePhase>;
  cartChanges: string[];
  acceptChanges: ()=>void;
  verifyCart: ()=>Promise<void>;
  catalogError:string;
  loadingDrop?:Drop;
  retryCatalog:()=>void;
  cart: CartLine[];
  count: number;
  changeQuantity: (slug: string, color: ProductColor, delta: number) => void;
  colors: Record<string, ProductColor[]> | null;
  selectedColors: Record<string, string>;
  selectColor: (slug: string, color: string) => void;
  position: { current: RackPosition | null };
};

const RackSessionContext = createContext<RackSession | null>(null);

export function RackSessionProvider({ children }: { children: ReactNode }) {
  const [state,setState]=useState<{snapshot:Snapshot|null;cart:CartLine[];changes:string[]}>({
    snapshot:null,cart:[],changes:[],
  });
  const {snapshot,cart,changes}=state;
  const catalog=snapshot?.catalog??null;
  const colors=snapshot?.colors??null;
  const [now,setNow]=useState(0);
  const phase=catalog?salePhase(catalog.drop,now):'closed';
  const [catalogError,setCatalogError]=useState('');
  const [loadingDrop,setLoadingDrop]=useState<Drop>();
  const retryRef=useRef<()=>Promise<Snapshot|null>>(async()=>null);
  const cartRevision=useRef(0);
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const position = useRef<RackPosition | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let pending:Promise<Snapshot|null>|undefined;
    const fetchSnapshot=async():Promise<Snapshot|null>=>{
      const requested=new URLSearchParams(window.location.search).get('drop');
      for(let attempt=0;attempt<3;attempt++){
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]);
        try{
          const [data,palette]=await Promise.all([
            loadCatalog(requested,signal,drop=>{if(!signal.aborted)setLoadingDrop(drop);}),
            loadColors(signal),
          ]);
          if(controller.signal.aborted)return null;
          if(!data){
            // A successful empty result means the drop is no longer public.
            setState({snapshot:null,cart:[],changes:[]});
            setLoadingDrop(undefined);
            setCatalogError(requested?'This drop is unavailable.':'There is no active collection right now. Try again shortly.');
            return null;
          }
          const pictures=readStudio(data.drop.theme).pictureShelves;
          data.shelves=data.shelves.filter(s=>data.products.some(p=>p.shelf===s.shelf_code)||(pictures?.[s.shelf_code]?.enabled&&safeMedia(pictures[s.shelf_code].image)));
          data.products=data.products.filter(item=>{
            const pic=pictures?.[item.shelf];
            return !(pic?.enabled&&safeMedia(pic.image));
          });
          const next={catalog:data,colors:palette};
          setState(current=>{
            const updated=reconcileCart(current.cart,current.snapshot?.catalog??null,next);
            return {snapshot:next,cart:updated.cart,changes:[...current.changes,...updated.changes]};
          });
          setNow(Date.now());
          setCatalogError('');
          return next;
        }catch{
          if(controller.signal.aborted)return null;
          if(attempt<2)await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
        }
        if(controller.signal.aborted)return null;
      }
      setCatalogError('We couldn’t refresh the collection. Check your connection and try again.');
      return null;
    };
    const refresh=()=>pending??=fetchSnapshot().finally(()=>{pending=undefined;});
    retryRef.current=refresh;
    void refresh();
    const timer=window.setInterval(refresh,30000);
    window.addEventListener('focus',refresh);
    window.addEventListener('online',refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('online',refresh);
    };
  }, []);

  useEffect(() => {
    function bounce(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest('button:not(:disabled), .image-button, .nameplate a, .browse, .topbar > a, .product-page > a, .rack-drawer a');
      if (!control || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      control.getAnimations().filter(animation => animation.id === 'game-press').forEach(animation => animation.cancel());
      control.animate([{ scale: '1' }, { scale: '.93', offset: .35 }, { scale: '1' }],
        { duration: 250, easing: 'ease-in-out', id: 'game-press' });
    }
    document.addEventListener('click', bounce, true);
    return () => document.removeEventListener('click', bounce, true);
  }, []);

  const [night,setNight]=useState(false);
  useEffect(()=>{try{setNight(localStorage.getItem('brownout')==='on');}catch{}},[]);
  const appearance=JSON.stringify(catalog?.drop??null);
  // Apply to the document so drawers, portals and product routes share the same palette.
  useEffect(()=>{
    const drop:Drop|null=JSON.parse(appearance);
    if(!drop)return;
    const root=document.documentElement;
    const config=readStudio(drop.theme).brownout??{};
    const colors={...drop.theme};
    if(night&&config.enabled!==false){
      Object.assign(colors,nightPalette(config,drop.theme.layout));
      const image=safeMedia(config.background);
      root.dataset.brownout=brownoutPreset(config.preset||drop.theme.layout||'aero');
      if(image)root.style.setProperty('--brownout-art','url('+JSON.stringify(image)+')');
    }
    for(const [key,value] of Object.entries(colors)){
      if(/^#[0-9a-f]{6}$/i.test(value))root.style.setProperty('--theme-'+key,value);
    }
    return ()=>{
      delete root.dataset.brownout;
      root.style.removeProperty('--brownout-art');
      for(const key of Object.keys(colors))root.style.removeProperty('--theme-'+key);
    };
  },[night,appearance]);

  useEffect(()=>{
    const drop:Drop|null=JSON.parse(appearance);
    if(!drop)return;
    const family=drop.heading_font_key==='serif'?'Georgia,serif':drop.heading_font_key==='monospace'?'ui-monospace,monospace':'Arial,sans-serif';
    document.documentElement.style.setProperty('--heading-family',family);
    document.documentElement.style.setProperty('--body-family',drop.body_font_key==='serif'?'Georgia,serif':drop.body_font_key==='monospace'?'ui-monospace,monospace':'Arial,sans-serif');
    const root=document.documentElement;
    const studio=readStudio(drop.theme);
    const background=studio.media?.background;
    const backdrop=!background?.hidden&&safeMedia(background?.image);
    root.style.setProperty('--store-canvas',backdrop?'linear-gradient(#ffffff55,#ffffff55), url('+JSON.stringify(backdrop)+') center / cover fixed':themeBackground(drop.theme));
    if(drop.theme.layout==='8bit')root.style.setProperty('--arcade-hero',themeBackground(drop.theme,'hero'));
    root.dataset.storeTheme = !drop.theme.layout||drop.theme.layout==='last-trip'?'aero':drop.theme.layout;
    const faces:FontFace[]=[];
    const links:HTMLLinkElement[]=[];
    let active=true;
    for(const key of ['heading','body','button','label'] as const){
      const fallbackFont=drop.theme.layout==='8bit'&&(key==='heading'||key==='button'||key==='label')
        ? googleFontUrl('Oxanium')
        : googleFontUrl(fontSuggestions.find(font=>font.role===key)!.name);
      const google=parseGoogleFont(drop.theme[key+'-google-font'] || fallbackFont);
      if(google){
        const link=document.createElement('link');
        link.rel='stylesheet';link.href=google.url;document.head.append(link);links.push(link);
        root.style.setProperty('--'+key+'-family','"'+google.name+'", sans-serif');
      }
      const path=key==='heading'?drop.heading_font_path:key==='body'?drop.body_font_path:null;
      if(path && /^(https:\/\/|\/(?![\/\\]))[^\s\\]+$/u.test(path)){
      const face=new FontFace('Store'+key,`url(${JSON.stringify(path)})`);
      faces.push(face);
      void face.load().then(loaded=>{if(active){document.fonts.add(loaded);root.style.setProperty('--'+key+'-family','Store'+key);}}).catch(()=>{});
      }
    }
    document.title=plainStorefrontText(drop.brand_name||BRAND)+' · '+plainStorefrontText(drop.title);
    return ()=>{
      delete root.dataset.storeTheme;
      root.style.removeProperty('--store-canvas');
      root.style.removeProperty('--arcade-hero');
      active=false;links.forEach(link=>link.remove());faces.forEach(face=>document.fonts.delete(face));
      for(const key of ['heading','body','button','label'])root.style.removeProperty('--'+key+'-family');

    };
  },[appearance]);

  // A scheduled opening or closing should take effect even between polls.
  const opens=catalog?.drop.preorder_opens_at;
  const closes=catalog?.drop.preorder_closes_at;
  useEffect(()=>{
    const boundary=Math.min(...[opens,closes].map(value=>Date.parse(value??'')).filter(value=>value>now));
    if(!Number.isFinite(boundary))return;
    const timer=setTimeout(()=>setNow(Date.now()),Math.min(2147483647,Math.max(0,boundary-Date.now())));
    return ()=>clearTimeout(timer);
  },[now,opens,closes]);

  function changeQuantity(slug:string,color:ProductColor,delta:number){
    cartRevision.current++;
    const timestamp=Date.now();
    setState(current=>{
      const data=current.snapshot;
      if(!data||(delta>0&&salePhase(data.catalog.drop,timestamp)!=='open'))return current;
      const updated=changeLine(current.cart,data,slug,color.slug,delta);
      if(updated===current.cart)return current;
      const checked=reconcileCart(updated,data.catalog,data);
      return {...current,cart:checked.cart,changes:[...current.changes,...checked.changes]};
    });
  }

  async function verifyCart(){
    if(!cart.length||changes.length)throw Error('Review your updated cart before ordering.');
    if(catalog&&extraProgress(catalog,cart).blocked)throw Error('Meet the minimum for extras or remove them before checkout.');
    if(cart.length>30)throw Error('Please keep each order to 30 different items or fewer.');
    const revision=cartRevision.current;
    const fresh=await retryRef.current();
    if(!fresh)throw Error('Could not confirm availability. Check your connection and try again.');
    if(salePhase(fresh.catalog.drop,Date.now())!=='open')throw Error('Preorders are closed.');
    if(revision!==cartRevision.current||reconcileCart(cart,catalog,fresh).changes.length)
      throw Error('Your cart changed. Review it before submitting again.');
  }

  const count = cart.reduce((total, line) => total + line.quantity, 0);
  const picture = catalog?.drop.theme['background-image']?.trim();
  const opacity = Number(catalog?.drop.theme['background-image-opacity'] ?? 18) || 18;
  return (
    <RackSessionContext.Provider value={{
      catalog,catalogError,loadingDrop,retryCatalog:()=>void retryRef.current(),cart,count,changeQuantity,colors,selectedColors,position,
      extras:catalog?extraProgress(catalog,cart):null,night,setNight,phase,cartChanges:changes,verifyCart,acceptChanges:()=>setState(current=>({...current,changes:[]})),
      selectColor: (slug, color) => setSelectedColors(current => ({ ...current, [slug]: color })),
    }}>
      {picture && /^https:\/\//i.test(picture) && <img className="faded-drop-background" src={picture} alt="" aria-hidden="true" style={{opacity: Math.min(40, Math.max(5, opacity))/100}}/>}
      {children}
    </RackSessionContext.Provider>
  );
}

export function useRackSession() {
  const session = useContext(RackSessionContext);
  if (!session) throw new Error('Missing rack session provider');
  return session;
}

export function useProductColor(slug: string) {
  const { colors, selectedColors, selectColor } = useRackSession();
  const options = colors === null ? placeholderColors : (colors[slug] ?? []);
  const color = options.find(option => option.slug === selectedColors[slug]) ?? options[0];
  return { options, color, select: (option: string) => selectColor(slug, option) };
}
