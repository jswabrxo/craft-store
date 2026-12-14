'use client';
import {Brownout} from './drop-community';
import {onExtrasTab} from '@/lib/cart';
import {readStudio,shapes} from '@/lib/drop-studio';

import { CartIcon } from './cart-icon';
import {plainStorefrontText} from '@/lib/storefront-link';
import { api } from '@/lib/supabase';
import { productPath, type Drop } from '@/lib/catalog';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { peso } from '@/lib/products';
import { useRackSession } from './rack-session';

export default function RackMenu({ onSectionNavigate }: { onSectionNavigate: (id: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const unlock = useRef<(() => void) | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [pastDrops, setPastDrops] = useState<Pick<Drop,'slug'|'title'|'theme'>[] | null>(null);
  const [pastDropsError, setPastDropsError] = useState(false);
  const { count, position, catalog } = useRackSession();
  const studio=readStudio(catalog?.drop.theme);
  const showArchive = catalog?.drop.theme?.['rack-menu-archive'] !== 'off';
  useEffect(() => {
    if (!open || !showArchive) return;
    let active = true;
    setPastDropsError(false);
    void api('/rest/v1/drops?select=slug,title,theme&is_published=eq.true&is_active=eq.false&order=slug.desc')
      .then((rows: Pick<Drop,'slug'|'title'|'theme'>[]) => {
        if (active) setPastDrops(rows.filter(drop => drop.theme?.['show-in-archive'] !== 'off'));
      }).catch(() => { if (active) setPastDropsError(true); });
    return () => { active = false; };
  }, [open, showArchive]);
  const [closing, setClosing] = useState(false);
  const router = useRouter();
  const products=(catalog?.products??[]).filter(p=>!onExtrasTab(p));
  const shelves=(catalog?.shelves??[]).map(s=>({id:"shelf-"+s.shelf_code,label:s.title, products:studio.pictureShelves?.[s.shelf_code]?.enabled?[]:products.filter(item=>item.shelf===s.shelf_code)})).filter(s=>s.products.length||studio.pictureShelves?.[s.id.slice(6)]?.enabled);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    unlock.current?.();
  }, []);

  function openMenu() {
    const root = document.documentElement;
    root.classList.add('rack-menu-open');
    unlock.current = () => {
      root.classList.remove('rack-menu-open');
      unlock.current = null;
    };
    setOpen(true);
    dialog.current?.showModal();
    dialog.current?.scrollTo(0,0);
  }

  function closeMenu(afterClose?: () => void) {
    if (closeTimer.current || !dialog.current?.open) return;
    const finish = () => {
      closeTimer.current = null;
      dialog.current?.close();
      unlock.current?.();
      setOpen(false);
      setClosing(false);
      trigger.current?.focus({ preventScroll: true });
      afterClose?.();
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
    else {
      setClosing(true);
      closeTimer.current = setTimeout(finish, 180);
    }
  }

  function jumpTo(id: string) {
    closeMenu(() => onSectionNavigate(id));
  }

  function containFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return;
    const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), summary') ?? []).filter(control => control.getClientRects().length);
    if (!controls?.length) return;
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <>
      <button ref={trigger} id="rack-menu-trigger" className="rack-menu-trigger" type="button"
        aria-haspopup="dialog" aria-expanded={open} aria-controls="rack-menu" onClick={openMenu}>
        <span aria-hidden="true">☰</span> {studio.copy?.['rack-menu']||'Rack menu'}
      </button>
      <dialog ref={dialog} id="rack-menu" className={`rack-drawer${closing ? ' is-closing' : ''}`}
        aria-labelledby="rack-menu-title" onKeyDown={containFocus}
        onCancel={event => { event.preventDefault(); closeMenu(); }}
        onClick={event => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right ||
              event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
        }}>
        <div className="drawer-header">
          <h2 id="rack-menu-title">{studio.copy?.['rack-menu']||'Rack menu'}</h2>
          <button type="button" className="drawer-close" onClick={() => closeMenu()}><span aria-hidden="true">×</span> Close</button>
        </div>

        <nav aria-label="Rack navigation">
          <div className="menu-shortcuts">
          <a className="drawer-wishlist" href="#cart" aria-haspopup="dialog" aria-controls="cart-drawer" onClick={event => {
            event.preventDefault();
            jumpTo('cart');
          }}><span className="drawer-cart-label"><CartIcon className="drawer-cart-icon" /> Your cart</span> <span className="count">{count}</span></a>
          <button type="button" className="extra-action" onClick={()=>jumpTo('ikakabit')}>{catalog?.drop.theme['addon-title']?.trim()||'Ikakabit'}</button>
          </div>
          {catalog?.drop.is_active===false && <a className="drawer-current-drop" href="/">Back to current drop</a>}
          {shelves.map(shelf => <details className="drawer-shelf" key={shelf.id}>
            <summary>
             <span>{shapes[studio.shapes?.[shelf.id.slice(6)]??'']} {plainStorefrontText(shelf.label)}</span>
             <small>{shelf.products.length||'Picture'}</small>
            </summary>
            <a className="jump-shelf" href={'#'+shelf.id} onClick={event=>{event.preventDefault();jumpTo(shelf.id);}}>View shelf →</a>
            {shelf.products.length>0 && <ul>{shelf.products.map(item => <li key={item.slug}>
              <Link href={productPath(item.slug, catalog?.drop)} onNavigate={event => {
                event.preventDefault();
                closeMenu(() => {
                  position.current = {slug:item.slug,scrollY:window.scrollY,url:window.location.href,focusId:'rack-menu-trigger'};
                  router.push(productPath(item.slug,catalog?.drop));
                });
              }}><span>{item.name}</span><span>{peso(item.price)}</span></Link>
            </li>)}</ul>}
          </details>)}
          {showArchive && <details className="drawer-drop-archive">
            <summary>Taym Machine</summary>
            {pastDropsError ? <p>Could not load previous drops. Reopen the menu to retry.</p>
              : pastDrops === null ? <p>Loading previous drops…</p>
              : !pastDrops.length ? <p>No previous drops yet.</p>
              : <div className="drawer-archive-links">{pastDrops.map(drop => <a key={drop.slug} href={'/?drop='+encodeURIComponent(drop.slug)} aria-current={catalog?.drop.slug===drop.slug?'page':undefined}>{plainStorefrontText(drop.title)}</a>)}</div>}
          </details>}

        </nav>
        {studio.brownout?.enabled!==false&&<Brownout config={studio.brownout??{}}/>}
      </dialog>
    </>
  );
}
