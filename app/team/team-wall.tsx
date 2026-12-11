'use client';

import { useEffect, useState } from 'react';
import { Shuffle, Smile, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { legacyAsset } from '@/lib/legacy-assets';
import { responsiveImage } from '@/lib/image';

const PHOTO_BASE = '/legacy/images/employees/';

type Member = { id: string; name: string; surname: string; photoUrl: string };

function photoSrc(member: Member) {
  if (!member.photoUrl) return '';
  if (/^https?:\/\//i.test(member.photoUrl)) return legacyAsset(member.photoUrl);
  return `${PHOTO_BASE}${member.photoUrl}`;
}

function Portrait({member}:{member:Member}) {
  const [failed,setFailed] = useState(false);
  const src = photoSrc(member);
  return failed||!src?<div className="tw-photo-fallback"><Smile size={40}/><span>One of our humans.</span></div>:<img {...responsiveImage(src, '(max-width: 760px) 50vw, 300px', [384, 640])} alt={member.name||'Handysolver team member'} width={400} height={432} loading="lazy" onError={()=>setFailed(true)}/>;
}

export default function TeamWall({initial=[]}:{initial?:Member[]}){
  const [order,setOrder] = useState<Member[]>(initial);
  const [mix,setMix] = useState(0);
  useEffect(()=>{
    // On the static (Hostinger) build the page text is fixed at build time, so always refresh from Supabase.
    if(initial.length>0&&process.env.NEXT_PUBLIC_STATIC_EXPORT!=='1')return;
    const controller=new AbortController();
    fetch('/api/team',{signal:controller.signal}).then(async r=>{
      if(!r.ok)return;
      const payload=await r.json();
      if(Array.isArray(payload.members))setOrder(payload.members);
    }).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  function shuffle(){
    setOrder(current=>{const next=[...current];for(let i=next.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[next[i],next[j]]=[next[j],next[i]];}return next;});
    setMix(n=>n+1);
  }
  if(order.length===0){
    return <section className="tw-wall" aria-labelledby="wall-title">
      <div className="tw-wall-top"><div><p className="hp-overline">THE PEOPLE PART</p><h2 id="wall-title">Different faces.<br/><em>One handy bunch.</em></h2></div></div>
      <div className="tw-grid"><div className="tw-photo-fallback"><Smile size={40}/><span>Gathering the bunch…</span></div></div>
    </section>;
  }
  return <section className="tw-wall" aria-labelledby="wall-title">
    <div className="tw-wall-top"><div><p className="hp-overline">THE PEOPLE PART</p><h2 id="wall-title">Different faces.<br/><em>One handy bunch.</em></h2></div><div className="tw-wall-action"><Button variant="outline" onClick={shuffle}><Shuffle size={16}/>Mix things up</Button><span className="sr-only" aria-live="polite">{mix>0?'Photo order shuffled.':''}</span></div></div>
    <div className="tw-grid" key={mix}>{order.map((member,index)=><figure className="tw-portrait" key={member.id}><div className="tw-photo"><Portrait member={member}/></div><figcaption><span>{[member.name, member.surname].filter(Boolean).join(' ')||'part of the handy bunch'}</span><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span></figcaption></figure>)}<a className="tw-you" href="/careers/open-roles"><Smile size={40} aria-hidden="true"/><span>And maybe…<br/><em>you?</em></span><small>Find your next thing <ArrowUpRight size={18}/></small></a></div>
  </section>;
}
