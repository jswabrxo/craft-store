'use client';
import {BRAND,readStudio,safeMedia} from '@/lib/drop-studio';
import {themeBackground} from '@/lib/theme-backgrounds';

import {plainStorefrontText} from '@/lib/storefront-link';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { parseGoogleFont, googleFontUrl, fontSuggestions } from '@/lib/theme-fonts';
import { loadCatalog, type Drop, type Shelf, type Product } from '@/lib/catalog';
import { loadColors, placeholderColors, type ProductColor } from '@/lib/colors';

type RackPosition = { slug: string; scrollY: number; url: string; focusId?: string };
type CartLine = { slug: string; color: ProductColor; quantity: number };
type RackSession = {
  catalog: {drop:Drop;products:Product[];shelves:Shelf[]} | null;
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
  const [catalog, setCatalog] = useState<{drop:Drop;products:Product[];shelves:Shelf[]} | null>(null);
  const [catalogError,setCatalogError]=useState('');
  const [loadingDrop,setLoadingDrop]=useState<Drop>();
  const retryRef=useRef<()=>void>(()=>{});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [colors, setColors] = useState<Record<string, ProductColor[]> | null>(null);
  const [selectedColors, setSelectedColors] = useState<Record<string, string>>({});
  const position = useRef<RackPosition | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let pending=false;
    const refresh=async()=>{
      if(pending || controller.signal.aborted) return;
      pending=true;
      const requested=new URLSearchParams(window.location.search).get('drop');
      setCatalogError('');
      try {
        for (let attempt=0; attempt<3; attempt++) {
          const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]);
          try {
            const [data,palette]=await Promise.all([
              loadCatalog(requested,signal,drop=>{if(!signal.aborted)setLoadingDrop(drop);}),
              loadColors(signal),
            ]);
            if(controller.signal.aborted)return;
            if (!data) {
              setCatalogError(requested?'This drop is unavailable.':'There is no active collection right now. Try again shortly.');
              return;
            }
            setCatalog(data);
            setColors(palette);
            return;
          } catch {
            if(controller.signal.aborted)return;
            if(attempt===2) throw new Error('Collection unavailable');
            await new Promise(resolve=>setTimeout(resolve,600 * (attempt+1)));
          }
        }
      } catch {
        setCatalogError('We couldn’t connect to the collection. Try again in a moment.');
      } finally {
        pending=false;
      }
    };
    retryRef.current=()=>void refresh();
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

  const appearance=JSON.stringify(catalog?.drop??null);
  useEffect(()=>{
    const drop:Drop|null=JSON.parse(appearance);
    if(!drop)return;
    for(const [key,value] of Object.entries(drop.theme)) if(/^#[0-9a-f]{6}$/i.test(value)) document.documentElement.style.setProperty('--theme-'+key,value);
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
    document.title=BRAND+' · '+plainStorefrontText(drop.title);
    return ()=>{
      delete root.dataset.storeTheme;
      root.style.removeProperty('--store-canvas');
      root.style.removeProperty('--arcade-hero');
      active=false;links.forEach(link=>link.remove());faces.forEach(face=>document.fonts.delete(face));
      for(const key of ['heading','body','button','label'])root.style.removeProperty('--'+key+'-family');
      for(const key of Object.keys(drop.theme))root.style.removeProperty('--theme-'+key);
    };
  },[appearance]);

  useEffect(()=>{
    if(!catalog)return;
    setCart(current=>{
      const next=current.filter(line=>catalog.products.some(product=>product.slug===line.slug));
      return next.length===current.length?current:next;
    });
  },[catalog]);

  function changeQuantity(slug: string, color: ProductColor, delta: number) {
    setCart(current => {
      const matches = (line: CartLine) => line.slug === slug && line.color.slug === color.slug;
      const existing = current.find(matches);
      const quantity = Math.min(99, (existing?.quantity ?? 0) + delta);
      if (quantity <= 0) return current.filter(line => !matches(line));
      const line = { slug, color, quantity };
      return existing ? current.map(item => matches(item) ? line : item) : [...current, line];
    });
  }

  const count = cart.reduce((total, line) => total + line.quantity, 0);
  const picture = catalog?.drop.theme['background-image']?.trim();
  const opacity = Number(catalog?.drop.theme['background-image-opacity'] ?? 18) || 18;
  return (
    <RackSessionContext.Provider value={{
      catalog,catalogError,loadingDrop,retryCatalog:()=>retryRef.current(),cart, count, changeQuantity, colors, selectedColors, position,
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
