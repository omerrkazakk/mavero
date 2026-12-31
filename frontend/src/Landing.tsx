import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ArrowRight,Armchair,CalendarDays,ScanLine,Play,MapPin} from 'lucide-react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {Brand,Venue} from './Venue';
import type {Table} from './main';
import './approved.css';
gsap.registerPlugin(ScrollTrigger);
const stages=[
 ['Mekânı keşfet','Pencereden terasa, Vento’nun masalarını gezin.','/reserve'],
 ['Masaya yaklaş','Servis başlamadan masanın bulunduğu köşeyi inceleyin.','/reserve'],
 ['Masanı seç','Grubunuza uygun masayı bulun.','/reserve'],
 ['Yerini ayırt','Tarih ve saat seçerek rezervasyonunuzu kaydedin.','/reserve'],
 ['Menüyü döndür','Malzemeleri ve sunumu her açıdan inceleyin.','/guest/menu'],
 ['Siparişini oluştur','Seçtiğiniz ürünleri demo masanıza ekleyin.','/guest/menu'],
 ['Mutfakta','Demo masada siparişin hazırlanış adımlarını izleyin.','/guest/table'],
 ['Servis ve adisyon','Masadan servis isteyin ve hesabı inceleyin.','/guest/table'],
 ['Canlı restoran','İşletme panelinde masa durumlarını ve rezervasyonları takip edin.','/']
];
export default function Landing(){
 const root=useRef<HTMLDivElement>(null),[skip,setSkip]=useState(false),[live,setLive]=useState(false),[stage,setStage]=useState(0),[selected,select]=useState<number|null>(null);
 const tables=useQuery<Table[]>({queryKey:['tables'],queryFn:async()=>{const r=await fetch('/api/tables');if(!r.ok)throw Error();return r.json()}});
 useEffect(()=>{const media=gsap.matchMedia();if(!skip)media.add('(prefers-reduced-motion: no-preference)',()=>{gsap.from('.mv-hero-copy,.mv-landing header',{y:18,opacity:0,stagger:.12,duration:.75});gsap.from('.mv-hero-art',{scale:1.035,duration:1.5,ease:'power2.out'})},root);
 const ctx=gsap.context(()=>{gsap.utils.toArray<HTMLElement>('.mv-step').forEach((el,i)=>{ScrollTrigger.create({trigger:el,start:'top 62%',end:'bottom 62%',onToggle:self=>{if(self.isActive)setStage(i)}})})},root);return()=>{media.revert();ctx.revert()}},[skip]);
 return <div ref={root} className="mv-landing"><section className="mv-hero"><div className="mv-hero-art"/><header><Brand/><nav><a href="#journey">Deneyim</a><a href="/guest/table">Çözümler</a><a href="/">Demo</a></nav><a className="mv-login" href="/login">Giriş yap</a></header><div className="mv-hero-copy"><h1>Mekânı keşfet.<br/>Deneyimi yaşa.</h1><p>MAVERO, restoran deneyimini dijitalleştiren mekân, rezervasyon ve etkileşim platformudur.</p><div><a className="mv-ivory" href="/reserve">Restoranı keşfet <ArrowRight/></a><a href="/"> <Play size={18}/> Demoyu deneyimle</a></div></div>{live?<div className="mv-live-hero"><Venue tables={tables.data||[]} selected={selected} onSelect={select} initial="live"/><button onClick={()=>setLive(false)}>Kapat</button></div>:<><a className="mv-hotspot" href="/reserve?table=6"><MapPin size={15}/> Masa 06 · {tables.data?.find(t=>t.id===6)?.area||'Vento'}</a><button className="mv-rotate" onClick={()=>setLive(true)}>↻ &nbsp; 3D gezin</button></>}<button className="mv-skip" onClick={()=>setSkip(true)} hidden={skip}>Animasyonu atla</button></section><div className="mv-paths">{[[Armchair,'Mekânı gez','/reserve'],[CalendarDays,'Rezervasyon deneyimi','/reserve'],[ScanLine,'Etkileşim çözümleri','/guest/menu']].map(([Icon,label,url])=>{const I=Icon as typeof Armchair;return <a key={String(label)} href={String(url)}><I/>{String(label)}<ArrowRight size={18}/></a>})}</div><section id="journey" className="mv-journey"><div className="mv-storypic" style={{backgroundImage:'url(/images/'+(stage<4?'floor.webp':stage<7?'photo-margherita-pizza.webp':stage===7?'vento-interior.webp':'welcome.webp')+')'}}>{stage>0&&stage<4&&!skip&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&<StoryScene tables={tables.data||[]} stage={stage}/>}</div><div>{stages.map(([title,copy,href])=><article className="mv-step" key={title}><h2>{title}</h2><p>{copy}</p><a href={href}>Deneyimi aç <ArrowRight size={17}/></a></article>)}</div></section></div>
}
import {lazy,Suspense} from 'react';
import {SceneGuard} from './Venue';
const Scene=lazy(()=>import('./DiningScene'));
function StoryScene({tables,stage}:{tables:Table[];stage:number}){const [id,setId]=useState(6);return <SceneGuard fallback={null}><Suspense fallback={null}><Scene tables={tables} selected={id} occupied={[]} onSelect={setId} mode={stage===3?'guest':'table'}/></Suspense></SceneGuard>}

