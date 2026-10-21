'use client';
import {useEffect, useState} from 'react';

type Topic = 'Conflict'|'Energy'|'Sanctions'|'Maritime';
type Article = {title:string;url:string;domain:string;seenDate:string;language:string;sourceCountry:string};
type Result = {articles?:Article[];fetchedAt?:string;stale?:boolean;warning?:string;error?:string;retryAfterSeconds?:number};
const topics:Topic[] = ['Conflict','Energy','Sanctions','Maritime'];
function readableDate(value:string){
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  const date = match ? new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`) : new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC';
}
export default function CountryNews({country,initialTopic='Conflict'}:{country:string;initialTopic?:Topic}){
  const [topic,setTopic]=useState<Topic>(initialTopic);
  const [language,setLanguage]=useState<'English'|'All'>('English');
  const [result,setResult]=useState<Result|null>(null);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError('');setResult(null);
    void (async()=>{
      try{
        const response=await fetch(`/api/news?category=${encodeURIComponent(topic)}&country=${encodeURIComponent(country)}`,{signal:controller.signal});
        const data=await response.json() as Result;
        if(!response.ok) throw new Error(data.error||`HTTP ${response.status}`);
        if(!controller.signal.aborted)setResult(data);
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'News unavailable');}
      finally{if(!controller.signal.aborted)setLoading(false);}
    })();
    return ()=>controller.abort();
  },[country,topic]);
  const articles=(result?.articles||[]).filter(a=>language==='All'||a.language.toLowerCase()==='english');
  return <section className="rounded-lg border border-[#2b3b50] bg-[#0b1727] p-3 space-y-3" aria-label={`${country} live news`}>
    <div><h5 className="text-sm font-semibold text-cyan-300">Latest reporting · {country}</h5><p className="text-[11px] muted">GDELT headline matches, not verified country incidents</p></div>
    <div className="flex flex-wrap gap-1">{topics.map(t=><button key={t} onClick={()=>setTopic(t)} className={`rounded-md border px-2 py-1 text-[11px] ${topic===t?'border-cyan-400 text-cyan-300':'border-[#2b3b50] muted'}`}>{t}</button>)}</div>
    <label className="flex items-center gap-2 text-xs muted">Language <select value={language} onChange={e=>setLanguage(e.target.value as 'English'|'All')} className="rounded bg-[#101f32] border border-[#2b3b50] px-2 py-1 text-slate-100"><option>English</option><option value="All">All</option></select></label>
    {loading&&<p className="text-xs muted">Loading country reporting…</p>}
    {error&&<p role="alert" className="text-xs text-amber-300">{error}. The provider may be rate-limiting requests; try later.</p>}
    {result?.fetchedAt&&<p className="text-[11px] muted">Retrieved {readableDate(result.fetchedAt)}{result.stale?' · Cached results':''}</p>}
    {result?.warning&&<p className="text-xs text-amber-300">{result.warning}</p>}
    {!loading&&!error&&result&&articles.length===0&&<p className="text-xs muted">No matching {language==='English'?'English-language ':''}articles returned. Try another topic or language.</p>}
    <div className="space-y-2 max-h-[330px] overflow-auto">{articles.slice(0,12).map((a,i)=><a key={`${a.url}-${i}`} href={a.url} target="_blank" rel="noopener noreferrer" className="block rounded-md border border-[#26374b] p-2 hover:border-cyan-500"><p className="text-xs font-medium">{a.title}</p><p className="text-[11px] muted mt-1">{a.domain} · {readableDate(a.seenDate)}</p><p className="text-[11px] text-cyan-300 mt-1">Open source ↗</p></a>)}</div>
    <p className="text-[11px] text-amber-300">Search matches may refer to a country without describing an event inside it. Check original sources; timestamps are GDELT indexing times.</p>
  </section>;
}
