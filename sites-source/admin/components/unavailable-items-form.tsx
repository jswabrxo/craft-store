'use client';

import { useState } from 'react';

export function UnavailableItemsForm({items, notice, editable, busy, onSave}: {
  items: {name: string; color: string; quantity: number; stock?: number | null}[];
  notice?: string | null;
  editable: boolean;
  busy: boolean;
  onSave: (lines: number[], action: "notice" | "flag" | "stock", amount?: number) => void;
}) {
  const saved = notice?.startsWith('lines:') ? new Set(notice.slice(6).split(',').map(Number)) : new Set<number>();
  const [selected, setSelected] = useState(saved);
  const [stockAmount, setStockAmount] = useState("0");
  const lines=items.flatMap((_,index)=>selected.has(index)?[index]:[]);
  const amount=Number(stockAmount);
  const validAmount=stockAmount.trim()!=="" && Number.isInteger(amount) && amount>=0 && amount<=1000000;
  const changed = (!!notice&&!notice.startsWith("lines:")) || items.some((_, index) => selected.has(index) !== saved.has(index));

  return <form className="store-form" onSubmit={event=>{
    event.preventDefault();
    if(!editable || busy || !changed)return;
    onSave(lines,'notice');
  }}>
    <fieldset className="unavailable-checklist" disabled={!editable || busy}>
      <legend>Out-of-stock items</legend>
      {items.map((item,index)=><label key={index}>
        <input type="checkbox" checked={selected.has(index)} onChange={event=>{
          const checked=event.currentTarget.checked;
          setSelected(previous=>{
            const next=new Set(previous);
            if(checked)next.add(index);
            else next.delete(index);
            return next;
          });
        }}/>
        <span>{item.name} · {item.color} (×{item.quantity}){item.stock!=null&&<> · {item.stock} in stock</>}</span>
      </label>)}
    </fieldset>
    {editable&&<button className="admin-action" disabled={busy || !changed}>
      {changed && !selected.size?'Clear out-of-stock notice':'Show out-of-stock notice'}
    </button>}
    {editable&&<details className="studio-card">
      <summary>Inventory and other orders</summary>
      <p>Only selected variants with zero stock can be flagged on other unpaid orders awaiting fulfillment.</p>
      <button type="button" className="admin-action" disabled={busy||!lines.some(index=>items[index].stock===0)} onClick={()=>{
        if(window.confirm('Save this notice and flag matching zero-stock items on other unpaid orders without reported transfers?'))onSave(lines,'flag');
      }}>Save notice and flag other orders</button>
      <label>Set stock for selected variants<input type="number" min="0" max="1000000" step="1" value={stockAmount} onChange={event=>setStockAmount(event.target.value)}/></label>
      <button type="button" className="admin-action" disabled={busy||!lines.length||!validAmount} onClick={()=>{
        const variants=lines.map(index=>items[index].name+' / '+items[index].color).join(', ');
        if(window.confirm('Set inventory to '+amount+' for '+variants+' and save this order’s notice?'))onSave(lines,'stock',amount);
      }}>Set stock and save notice</button>
    </details>}
  </form>;
}
