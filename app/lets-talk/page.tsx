import type { Metadata } from 'next';
import { OG_DEFAULTS } from '@/lib/seo';
import { ArrowUpRight, Asterisk, MapPin } from 'lucide-react';
import PlayfulHeader from '../playful-header';
import BreadcrumbsJsonLd from '../breadcrumbs-jsonld';
import MessageBuilder from './message-builder';
import DirectContact from './direct-contact';
import '../playful-home.css';
import './talk.css';

export const metadata:Metadata={title:"Let’s talk | Handysolver",description:'Bring your ideas, questions and everyday business headaches. Start a conversation with Handysolver.',alternates:{canonical:'/lets-talk'},openGraph:{ ...OG_DEFAULTS,title:"Let’s talk | Handysolver",description:'Bring your ideas, questions and everyday business headaches. Start a conversation with Handysolver.',url:'/lets-talk'}};
export default function LetsTalk(){return <div className="handy-home talk-page"><BreadcrumbsJsonLd items={[{ name: 'Home', path: '/' }, { name: "Let’s talk", path: '/lets-talk' }]} /><a className="hp-skip" href="#main">Skip to contact</a><PlayfulHeader/>
  <main id="main" className="hp-wrap">
    <section className="lt-main"><div className="lt-intro"><p className="hp-overline">BIG IDEA? SMALL HEADACHE? SAY HELLO.</p><h1>Bring the<br/><em>messy version.</em></h1><p className="lt-lede">The unfinished idea. The daily workaround.<br/>The &ldquo;there must be a better way.&rdquo;<br/>Let&rsquo;s start there.</p><div className="lt-note"><Asterisk size={29} aria-hidden="true"/><p>You don&rsquo;t need<br/>all the answers.<br/><em>Just a hello.</em></p></div><DirectContact/></div><MessageBuilder/></section>
    <section className="lt-details"><div className="lt-location"><MapPin size={28} aria-hidden="true"/><div><p className="hp-overline">BASED IN GURUGRAM. OPEN TO GOOD IDEAS.</p><h2>A real place.<br/><em>Real people.</em></h2><address>C 705, Pioneer Urban Square<br/>Golf Course Extension Road, Sector 62<br/>Gurugram, Haryana 122101, India</address></div><a href="https://www.google.com/maps/search/?api=1&query=C+705+Pioneer+Urban+Square+Sector+62+Gurugram" target="_blank" rel="noopener noreferrer">Find us on the map <ArrowUpRight size={17}/></a></div><div className="lt-career"><p className="hp-overline">LOOKING FOR YOUR NEXT CHAPTER?</p><h2>Different conversation.<br/><em>Same company.</em></h2><p>If you&rsquo;re here to join the team, start with our open roles.</p><a href="/careers/open-roles">Find your next thing <ArrowUpRight size={20}/></a></div></section>
  </main><footer className="hp-footer hp-wrap"><div className="hp-footer-top"><p>Good work starts with a conversation.</p><div><a href="/team">Our people</a><a href="/careers">Careers</a></div></div><div className="hp-footer-bottom"><span>© {new Date().getFullYear()} Handysolver</span><span>Gurugram, India. Good ideas travel.</span><span className="hp-cert"><img src="/lovable-certified.svg" alt="Lovable Certified" width="171" height="40" loading="lazy" decoding="async"/></span></div></footer></div>;}
