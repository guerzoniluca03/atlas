'use client';
import Link from 'next/link';
import {useState} from 'react';
import {countries,type CountryProfile} from '@/data/countries';
import type {InfrastructureAsset} from '@/data/infrastructure';
import CountryNews from './CountryNews';
import CountryWorkspace from './CountryWorkspace';
import InfrastructurePanel from './InfrastructurePanel';
const sections=['Elections','News','Energy assets','Sanctions','Market exposure'] as const;
export default function CountryHub({country,onCountryChange}:{country:CountryProfile;onCountryChange:(country:CountryProfile)=>void}){
 const [section,setSection]=useState<typeof sections[number]>('Elections');
 const [asset,setAsset]=useState<InfrastructureAsset|null>(null);
 const [enabled,setEnabled]=useState(true);
 const desk='/event-desk?country='+encodeURIComponent(country.name);
 return <section id="country-workspace" className="panel p-4 md:p-6 space-y-5 scroll-mt-28" aria-label={`${country.name} country workspace`}>
  <div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs accent tracking-widest">COUNTRY WORKSPACE · {country.region}</p><h2 className="text-2xl font-semibold mt-1">{country.name}</h2><p className="text-sm muted mt-2">Elections, reporting, energy infrastructure and policy exposure in one place.</p></div><Link href={desk} className="text-sm accent underline self-start">Open country in Event Desk ↗</Link></div>
  <label className="block text-xs muted max-w-sm">Change country<select aria-label="Change workspace country" value={country.name} onChange={e=>{const next=countries.find(c=>c.name===e.target.value);if(next)onCountryChange(next)}} className="block mt-1 w-full rounded-lg border border-[#2b3b50] bg-[#0b1727] p-2 text-sm text-slate-100">{countries.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
  <nav aria-label={`${country.name} workspace sections`} className="flex flex-wrap gap-2">{sections.map(s=><button key={s} onClick={()=>setSection(s)} aria-pressed={section===s} className={`rounded-lg border px-3 py-2 text-sm ${section===s?'border-cyan-400 text-cyan-300 bg-cyan-950/40':'border-[#2b3b50] text-slate-300'}`}>{s}</button>)}</nav>
  <div aria-live="polite">
   {section==='Elections'&&<div className="space-y-3"><h3 className="font-semibold">{country.name} elections</h3>{country.name==='Brazil'?<Link href={desk+'&tab=tracker'} className="block rounded-xl border border-cyan-700 bg-[#10293b] p-5 hover:border-cyan-300"><strong className="text-cyan-300">Brazil Election & EWZ Tracker ↗</strong><p className="text-sm text-slate-300 mt-2">Candidates and policies, company exposure, visual connections and developments.</p><p className="text-xs muted mt-2">Opens in Event Desk · Research snapshot 21 Oct 2026</p></Link>:<p className="text-sm muted">A verified election briefing has not been added for {country.name}. Election dates, candidates and programs: Not verified.</p>}<Link href={desk+'&tab=events'} className="inline-block text-sm accent underline">View or add {country.name} events in Event Desk ↗</Link><p className="text-xs muted">Event Desk records are saved on this browser. Original Claude records require a JSON import.</p></div>}
   {section==='News'&&<CountryNews country={country.name}/>}
   {section==='Energy assets'&&<InfrastructurePanel country={country.name} enabled={enabled} onEnabledChange={setEnabled} selected={asset} onSelect={a=>setAsset(asset?.id===a.id?null:a)} onVisibleChange={()=>{}}/>}
   {section==='Sanctions'&&<div className="space-y-3"><h3 className="font-semibold">Sanctions · {country.name}</h3><p className="text-sm muted">{country.sanctions}</p><p className="text-xs text-amber-300">Current legal restrictions and designations: Not verified. Reporting below is for research and does not establish that sanctions apply to this country, person or company.</p><CountryNews key="sanctions" country={country.name} initialTopic="Sanctions"/></div>}
   {section==='Market exposure'&&<CountryWorkspace country={country.name}/>}
  </div>
 </section>;
}
