'use client';

import {plainStorefrontText} from '@/lib/storefront-link';
import { LinkedCopy } from './linked-copy';
import { useEffect, useState } from 'react';

const comments = [
  ['xX_mHieLa_07_Xx', 'h3LLo p0! Parang profile ko nung 2008 yung blue tabs haha.', 3],
  ['kUiA_Pa0w', 'Top Objects muna bago mag-out. Nasa shelf na pala yung lilac!', 8],
  ['aTeh_Jh0y_143', 'yUng moon charm bagay sa bag ko. Pa-tag pag live na :3', 14],
  ['mArKie_bRb', 'Click mo yung swatches para makita yung ibang charm. Diamond ako dito.', 23],
  ['pRinCeSs_NhixX', 'sALAmAt sa pagbisita! May tatlong charm sa iisang lilac colorway. Add mE pLz ♡', 38],
] as const;

function LikeIcon() {
  return <svg className="profile-like-icon" viewBox="0 0 16 16" aria-hidden="true" width="14" height="14">
    <path fill="currentColor" d="M1 7h3v8H1zm4 0 3-3 1-3c2 0 3 1 2 4l-1 2h4c1 0 2 1 1 2l-1 5-2 1H5z"/>
  </svg>;
}

export function ProfileComments() {
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  return <div className="profile-wall">
    <h3>Wall comments</h3>
    <ol className="profile-comments" aria-label="Sample profile comments" tabIndex={0}>
      {comments.map(([name, message, likes], index) => <li key={name}>
        <img className="profile-avatar" src={"/images/profile-avatar-"+(index+1)+".webp"} alt="" loading="lazy"/>
        <div>
          <strong>{name}</strong>
          <p>{message}</p>
          <button type="button" aria-pressed={!!liked[index]} onClick={() => setLiked(previous => ({ ...previous, [index]: !previous[index] }))}>
            <LikeIcon />
            Like · {likes + Number(!!liked[index])}
          </button>
        </div>
      </li>)}
    </ol>
  </div>;
}

type PostActivity = { liked: boolean; shares: number; comments: string[] };
const initialActivity: PostActivity = { liked: false, shares: 0, comments: [] };

function ActivityCount({value}: {value: number}) {
  return <span className="profile-activity-count" key={value}>{value}</span>;
}

export function ProfilePost({author,body,image,dropSlug}:{author:string;body?:string;image:string;dropSlug:string}) {
  const [activity,setActivity]=useState(initialActivity);
  const [commentOpen,setCommentOpen]=useState(false);
  const [draft,setDraft]=useState('');
  const [shareMessage,setShareMessage]=useState('');
  const [storageLoaded,setStorageLoaded]=useState(false);
  const storageKey='odd-profile-activity:'+dropSlug;

  useEffect(()=>{
    try {
      const stored=JSON.parse(localStorage.getItem(storageKey)??'null');
      if(stored && typeof stored.liked==='boolean' && Number.isSafeInteger(stored.shares) &&
        stored.shares>=0 && Array.isArray(stored.comments) && stored.comments.every((comment:unknown)=>typeof comment==='string')) {
        setActivity(stored);
      }
    }catch{}
    setStorageLoaded(true);
  },[storageKey]);

  useEffect(()=>{
    if(!storageLoaded)return;
    try {localStorage.setItem(storageKey,JSON.stringify(activity));}catch{}
  },[storageKey,activity,storageLoaded]);

  async function sharePost(){
    setShareMessage('');
    const url=new URL(location.pathname,location.origin);
    url.searchParams.set('drop',dropSlug);
    url.hash='about';
    try {
      if(navigator.share)await navigator.share({title:plainStorefrontText(author),url:url.href});
      else {
        await navigator.clipboard.writeText(url.href);
        setShareMessage('Post link copied.');
      }
      setActivity(previous=>({...previous,shares:previous.shares+1}));
    }catch(error){
      if(!(error instanceof DOMException&&error.name==='AbortError'))setShareMessage('Could not share the post.');
    }
  }

  return <article className="profile-post">
    <header><img src={image} alt="" /><h2 id="about-title"><LinkedCopy text={author}/></h2></header>
    {body && <p><LinkedCopy text={body}/></p>}
    <img className="profile-post-photo" src={image} alt={plainStorefrontText(author)+' studio artwork'} loading="lazy"/>
    <div className="profile-post-actions">
      <button type="button" aria-pressed={activity.liked} onClick={()=>setActivity(previous=>({...previous,liked:!previous.liked}))}><LikeIcon /> {activity.liked?'Liked':'Like'} · <ActivityCount value={Number(activity.liked)}/></button>
      <button type="button" aria-expanded={commentOpen} aria-controls="profile-post-replies" onClick={()=>setCommentOpen(!commentOpen)}>Comment · <ActivityCount value={activity.comments.length}/></button>
      <button type="button" onClick={()=>void sharePost()}>Share · <ActivityCount value={activity.shares}/></button>
    </div>
    <small role="status">{shareMessage}</small>
    <div hidden={!commentOpen} id="profile-post-replies">
      <small>Comments on this post are saved on this device.</small>
      {activity.comments.length>0 && <ul className="profile-post-replies">{activity.comments.map((comment,index)=><li key={index}>{comment}</li>)}</ul>}
      <form onSubmit={event=>{
        event.preventDefault();
        const comment=draft.trim();
        if(!comment)return;
        setActivity(previous=>({...previous,comments:[...previous.comments,comment]}));
        setDraft('');
      }}>
        <label>Your comment<textarea rows={2} required maxLength={280} value={draft} onChange={event=>setDraft(event.target.value)}/></label>
        <button type="submit" disabled={!draft.trim()}>Post comment</button>
      </form>
    </div>
  </article>;
}
