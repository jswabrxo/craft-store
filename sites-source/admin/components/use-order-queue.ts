'use client';
import {useEffect,useState} from 'react';
import {orderFilters,orderPageSize,orderPath,readCount,type Queue} from '@/lib/order-query';
import {api} from '@/lib/supabase';

type Counts = Partial<Record<Queue,number|null>>;
type Result<T> = {key:string; rows:T[]; total:number|null; error?:string};

export function useOrderQueue<T>(token:string,visible:boolean,predicate:string,queue:Queue,sort:string,revision:number){
  const criteria=JSON.stringify([predicate,queue,sort]);
  const [cursor,setCursor]=useState({criteria,index:0});
  if(cursor.criteria!==criteria)setCursor({criteria,index:0});
  const page=cursor.index;
  const [result,setResult]=useState<Result<T>>();
  const [counts,setCounts]=useState<{key:string;values:Counts}>();
  const countsKey=JSON.stringify([predicate,revision]);
  const key=JSON.stringify([criteria,page,revision]);

  useEffect(()=>{
    if(!token||!visible)return;
    const controller=new AbortController();
    const {signal}=controller;
    const timer=setTimeout(async()=>{
      try{
        let total:number|null=null;
        const rows=await api(orderPath(predicate,queue,sort,page),
          {signal,headers:{Prefer:'count=exact'}},token,headers=>{total=readCount(headers);});
        if(signal.aborted)return;
        if(!Array.isArray(rows))throw Error('Invalid order list.');
        if(!rows.length&&page>0){setCursor({criteria,index:page-1});return;}
        setResult({key,rows,total});
      }catch(error){
        if(signal.aborted)return;
        if(error instanceof RangeError&&page>0){setCursor({criteria,index:0});return;}
        setResult({key,rows:[],total:null,error:error instanceof Error?error.message:'Could not load orders.'});
      }
    },predicate?250:0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[token,visible,key,predicate,queue,sort,page,criteria]);

  // Counts cover the complete filter result, independent of sorting and pagination.
  useEffect(()=>{
    if(!token||!visible)return;
    const controller=new AbortController();
    const {signal}=controller;
    const timer=setTimeout(async()=>{
      const values:Counts={};
      await Promise.all(orderFilters.map(async filter=>{
        try{
          await api(orderPath(predicate,filter.id),{method:'HEAD',signal,headers:{Prefer:'count=exact'}},
            token,headers=>{values[filter.id]=readCount(headers);});
        } catch { /* A failed count must not hide an order page. */ }
      }));
      if(!signal.aborted)setCounts({key:countsKey,values});
    },predicate?250:0);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[token,visible,countsKey,predicate]);

  const current=result?.key===key?result:undefined;
  const rows=current?.rows??[];
  const total=current?.total??null;
  const start=page*orderPageSize;
  return {
    rows, total, start, page, error:current?.error, loading:!current,
    counts:counts?.key===countsKey?counts.values:{},
    hasNext:total===null?rows.length===orderPageSize:start+rows.length<total,
    goTo:(index:number)=>setCursor({criteria,index:Math.max(0,index)}),
  };
}
