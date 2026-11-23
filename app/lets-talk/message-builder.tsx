'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Copy, Check, Send } from 'lucide-react';
import { CONTACT_EMAIL } from '@/lib/contact';

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EA4335" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2"/>
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
    </svg>
  );
}
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

const topics = ['Connect our systems', 'Build something custom', 'Automate the busywork', 'Still figuring it out'];
// Cloudflare Turnstile (spam check). Only active when a site key is set at build time (the static Hostinger build).
const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';
type TurnstileApi = { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
function loadTurnstile(): Promise<TurnstileApi | null> {
  const w = window as unknown as { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  return new Promise(resolve => {
    let s = document.querySelector<HTMLScriptElement>('script[data-turnstile]');
    if (!s) {
      s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.dataset.turnstile = '1';
      document.head.appendChild(s);
    }
    s.addEventListener('load', () => resolve(w.turnstile ?? null));
    s.addEventListener('error', () => resolve(null));
  });
}
export default function MessageBuilder(){
  const [token,setToken]=useState('');
  const shownAt=useRef(Date.now());
  const boxRef=useRef<HTMLDivElement>(null);
  const widgetId=useRef<string>('');
  const [channel,setChannel]=useState('whatsapp');
  const [topic,setTopic]=useState(topics[0]);
  const [name,setName]=useState('');
  const [company,setCompany]=useState('');
  const [message,setMessage]=useState('');
  const [email,setEmail]=useState('');
  const [trap,setTrap]=useState('');
  const [sending,setSending]=useState(false);
  const [status,setStatus]=useState('');
  useEffect(()=>{
    if(!TURNSTILE_KEY||channel!=='email'||!boxRef.current) return;
    let cancelled=false;
    loadTurnstile().then(api=>{
      if(cancelled||!api||!boxRef.current) return;
      widgetId.current=api.render(boxRef.current,{sitekey:TURNSTILE_KEY,callback:(t:string)=>setToken(t),'expired-callback':()=>setToken(''),'error-callback':()=>setToken('')});
    });
    return()=>{cancelled=true;setToken('');const w=window as unknown as{turnstile?:TurnstileApi};if(widgetId.current&&w.turnstile){try{w.turnstile.remove(widgetId.current);}catch{}widgetId.current='';}};
  },[channel]);
  const body=()=>`Hi Handysolver,\n\nI’d like to talk about: ${topic}.\n\n${message.trim()}\n\n${name.trim()}${company.trim()?`\n${company.trim()}`:''}`;
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(channel==='whatsapp'){
      window.location.href=`https://wa.me/919971815001?text=${encodeURIComponent(body())}`;
      setStatus('Continue in WhatsApp to review and send your message to +91 99718 15001. This page has not sent it.');
      return;
    }
    if(TURNSTILE_KEY&&!token){
      setStatus('Please wait for the security check above the Send button to finish, then try again.');
      return;
    }
    setSending(true);
    setStatus('');
    try{
      const res=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,company,topic,message,website:trap,cfToken:token,elapsed:Date.now()-shownAt.current})});
      const data=await res.json().catch(()=>({}));
      if(res.ok){
        setStatus(`Thank you, ${name.trim()}. Your message has been sent and we will reply to ${email.trim()}.`);
        setName('');setEmail('');setCompany('');setMessage('');
      }else{
        const w=window as unknown as{turnstile?:TurnstileApi};
        if(TURNSTILE_KEY&&widgetId.current&&w.turnstile){setToken('');try{w.turnstile.reset(widgetId.current);}catch{}}
        setStatus(data.error||`Something went wrong. Please try WhatsApp or write to ${CONTACT_EMAIL}.`);
      }
    }catch{
      setStatus(`We could not reach the server. Please try WhatsApp or write to ${CONTACT_EMAIL}.`);
    }finally{
      setSending(false);
    }
  }
  async function copy(){try{await navigator.clipboard.writeText(body());setStatus(channel==='whatsapp'?'Message copied. Paste it into WhatsApp to +91 99718 15001.':`Message copied. You can paste it into an email to ${CONTACT_EMAIL}.`);}catch{setStatus('Copy isn’t available here. Select your message to copy it manually.');}}
  return <form className="lt-form" onSubmit={submit}>
    <div className="lt-form-top"><span>A GOOD CONVERSATION STARTS HERE</span><Send size={22} aria-hidden="true"/></div>
    <h2>{'What’s on '}<em>{'your mind?'}</em></h2>
    <fieldset className="lt-channel"><legend>{'Let’s connect on'}</legend><RadioGroup value={channel} onValueChange={value=>{setChannel(value);setStatus('');}} className="lt-channel-options" aria-label="Contact method"><label data-active={channel==='whatsapp'}><RadioGroupItem value="whatsapp"/><WhatsAppIcon/><span>WhatsApp<small>Quick and easy</small></span></label><label data-active={channel==='email'}><RadioGroupItem value="email"/><EmailIcon/><span>Email<small>Sent from this page</small></span></label></RadioGroup></fieldset>
    <fieldset className="lt-topics"><legend>{'I’d like to…'}</legend>{topics.map(item=><Button key={item} type="button" variant="outline" aria-pressed={topic===item} onClick={()=>setTopic(item)}>{topic===item&&<Check size={13}/>} {item}</Button>)}</fieldset>
    <div className="lt-fields"><label>Your name <span>*</span><Input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} required maxLength={100} placeholder="What should we call you?"/></label><label>Company <small>(optional)</small><Input autoComplete="organization" value={company} onChange={e=>setCompany(e.target.value)} maxLength={150} placeholder="Where you make things happen"/></label>{channel==='email'&&<label className="lt-email">Your email <span>*</span><Input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={200} placeholder="Where should we reply?"/></label>}</div>
    <div className="lt-hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="website" tabIndex={-1} autoComplete="off" value={trap} onChange={e=>setTrap(e.target.value)}/></label></div>
    <label className="lt-message">The short version <span>*</span><Textarea value={message} onChange={e=>setMessage(e.target.value)} required maxLength={1800} rows={5} placeholder="What’s taking too much time? What would you love to make easier? A few lines are plenty."/></label>
    <div className="lt-message-meta"><span>No perfect brief needed.</span><span>{message.length}/1800</span></div>
    {TURNSTILE_KEY&&channel==='email'&&<div ref={boxRef} className="lt-turnstile" style={{margin:'12px 0',minHeight:65}}/>}
    <div className="lt-form-actions"><Button className="lt-send" type="submit" disabled={sending}>{channel==='whatsapp'?<><WhatsAppIcon/>Continue on WhatsApp</>:(sending?'Sending…':'Send message')} <ArrowUpRight size={18}/></Button><Button type="button" variant="ghost" onClick={copy} disabled={!message.trim()}><Copy size={15}/>Copy message</Button></div>
    <p className="lt-form-note">{channel==='whatsapp'?<>Opens WhatsApp with your message for +91 99718 15001. You review and send it there.<br/>This page does not submit or store your details.</>:<>Sends your message to {CONTACT_EMAIL}.<br/>We use your name and email only to reply to you.</>}</p>
    <p className="lt-status" role="status">{status}</p>
  </form>;
}
