'use client';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import InfrastructurePanel from '@/components/InfrastructurePanel';
import {demoPipelineAssets} from '@/data/demoPipeline';
import {infrastructureAssets, type InfrastructureAsset} from '@/data/infrastructure';
import {useEffect,useMemo,useState} from 'react';
import type {AttributedIncident} from '@/lib/eventAttribution';
import dynamic from 'next/dynamic';
import {Activity,Anchor,BarChart3,Earth,Flame,Landmark,Search,ShieldAlert,SlidersHorizontal} from 'lucide-react';
import {events, type Incident, type Category} from '@/data/events';
import {countries, type CountryProfile} from '@/data/countries';
import LiveNews from '@/components/LiveNews';

import SourceMonitor from '@/components/SourceMonitor';
import MarketsTerminal from '@/components/MarketsTerminal';
import CountryHub from '@/components/CountryHub';
const AtlasMap=dynamic(()=>import('@/components/AtlasMap'),{ssr:false,loading:()=> <div className="h-[490px] grid place-items-center muted">Loading interactive map…</div>});
const categories=['All','Conflict','Energy','Sanctions','Maritime'] as const;
const icons={All:ShieldAlert,Conflict:ShieldAlert,Energy:Flame,Sanctions:Landmark,Maritime:Anchor};
export default function Home(){const [infrastructureEnabled,setInfrastructureEnabled]=useState(true);const [demoRouteEnabled,setDemoRouteEnabled]=useState(false);const [visibleAssets,setVisibleAssets]=useState<InfrastructureAsset[]>(infrastructureAssets);const [selectedAsset,setSelectedAsset]=useState<InfrastructureAsset|null>(null);const [category,setCategory]=useState<'All'|Category>('All');const [query,setQuery]=useState('');const [live,setLive]=useState(false);const [reports,setReports]=useState<AttributedIncident[]>([]);const [reportStatus,setReportStatus]=useState('');const [reportLoading,setReportLoading]=useState(false);const [selected,setSelected]=useState<Incident|null>(null);const [country,setCountry]=useState<CountryProfile|null>(null);const [focusCountryWorkspace,setFocusCountryWorkspace]=useState(false);useEffect(()=>{if(country && focusCountryWorkspace)document.getElementById("country-workspace")?.scrollIntoView({behavior:"smooth",block:"start"})},[country,focusCountryWorkspace]);const dataset:Incident[]=live?reports:events;useEffect(()=>{if(!live)return;const controller=new AbortController();async function load(){setReportLoading(true);setReportStatus('');try{const responses=await Promise.all(categories.slice(1).map(c=>fetch('/api/reports?category='+c,{signal:controller.signal}).then(async r=>{if(!r.ok)throw new Error('Reports unavailable');return r.json() as Promise<{reports:AttributedIncident[];stale:boolean}>})));if(!controller.signal.aborted){setReports(responses.flatMap(r=>r.reports).map((r,i)=>({...r,id:i+10000})));if(responses.some(r=>r.stale))setReportStatus('Some reports are cached and may be outdated.');}}catch{if(!controller.signal.aborted){setReports([]);setReportStatus('Reports unavailable. No unverified data will be substituted.');}}finally{if(!controller.signal.aborted)setReportLoading(false)}}void load();return()=>controller.abort()},[live]);const filtered=useMemo(()=>dataset.filter(e=>(category==='All'||e.category===category)&&`${e.title} ${e.country} ${e.summary}`.toLowerCase().includes(query.toLowerCase())),[dataset,category,query]);return <div className="min-h-screen"><SiteHeader/><main className="max-w-[1600px] mx-auto p-4 md:p-6 space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="accent text-xs tracking-[.2em] mb-1">GLOBAL SITUATION ROOM</p><h2 className="text-2xl md:text-3xl font-semibold">Intelligence Overview</h2><p className="muted text-sm mt-1">Select a country on the globe or in Country Intelligence to explore elections, news, energy assets and sanctions.</p></div><div className="text-xs muted flex gap-2 items-center"><Activity size={14}/> {live?'Attributed reporting':'Offline sample dataset'}</div></div><Link href="/event-desk" className="panel block p-4 hover:border-cyan-500 transition"><p className="text-xs accent tracking-widest">EVENT DESK</p><h3 className="font-semibold mt-1">Events, scenario calculators & research notes ↗</h3><p className="text-xs muted mt-1">Browser-local saving · Import your Claude data export · No automatic equity or options feed</p></Link><section className="grid grid-cols-2 lg:grid-cols-4 gap-3">{categories.slice(1).map(c=>{const Icon=icons[c];return <button key={c} onClick={()=>setCategory(category===c?'All':c)} className={`panel text-left p-4 hover:border-cyan-600 transition ${category===c?'!border-cyan-400':''}`}><div className="flex items-center justify-between muted text-xs"><span>{c.toUpperCase()}</span><Icon size={18}/></div><p className="text-3xl font-semibold mt-3">{dataset.filter(e=>e.category===c).length}</p><p className="muted text-xs mt-1">{live?'News reports':'Synthetic events'}</p></button>})}</section><section className="grid lg:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)] gap-4"><div className="panel p-3 md:p-4 space-y-3"><div className="flex flex-wrap justify-between items-center gap-3"><h3 className="font-semibold flex items-center gap-2"><Earth size={18} className="accent"/> Event Map</h3><div className="flex gap-2 items-center text-xs muted"><SlidersHorizontal size={14}/> {filtered.length} visible markers</div></div><div className="flex flex-wrap items-center gap-2 text-xs"><button onClick={()=>{setLive(false);setSelected(null)}} className={!live?'accent underline':'muted'}>Demo scenarios</button><button onClick={()=>{setLive(true);setSelected(null)}} className={live?'accent underline':'muted'}>Attributed news reports</button>{reportLoading&&<span>Loading reports…</span>}{reportStatus&&<span className="text-amber-300">{reportStatus}</span>}</div><AtlasMap assets={infrastructureEnabled?[...visibleAssets,...(demoRouteEnabled?demoPipelineAssets:[])]:[]} onAssetSelect={a=>{setSelectedAsset(a);setSelected(null)}} items={filtered} selected={selected} onSelect={(event)=>{setSelected(event);setCountry(null)}} country={country} onCountrySelect={(value)=>{setFocusCountryWorkspace(true);setCountry(value);setSelected(null);setSelectedAsset(null)}}/><p className="muted text-xs">Globe imagery: three-globe example textures. {live?'Markers indicate approximate country centroids of news reports, not verified event locations.':'Marker locations are illustrative and do not represent verified events.'}</p></div><div className="panel p-4 flex flex-col gap-3"><h3 className="font-semibold flex items-center gap-2"><BarChart3 size={18} className="accent"/> Intelligence Feed</h3><div className="flex gap-2 items-center bg-[#0a1423] border border-[#2b3b50] rounded-lg px-3"><Search size={16} className="muted"/><input aria-label="Search events" className="bg-transparent outline-none py-3 text-sm w-full" placeholder="Search country or incident…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="flex flex-wrap gap-2">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={`text-xs px-3 py-1.5 rounded-full border ${category===c?'border-cyan-500 text-cyan-300 bg-cyan-950/40':'border-[#2b3b50] muted'}`}>{c}</button>)}</div><div className={`rounded-xl border p-4 ${selected ? 'border-cyan-500/70 bg-[#10283a]' : 'border-[#2b3b50] bg-[#0b1727]'}`} aria-live="polite"><div className="flex items-center justify-between gap-2 mb-3"><h4 className="font-semibold text-sm flex items-center gap-2"><ShieldAlert size={16} className="accent"/> Incident Dossier</h4>{selected && <button onClick={()=>setSelected(null)} className="text-xs muted hover:text-white" aria-label="Close incident dossier">Close ×</button>}</div>{selected?<div className="space-y-2"><p className="text-base font-semibold">{selected.title}</p><div className="flex flex-wrap gap-2 text-xs"><span className="rounded bg-[#213a50] px-2 py-1">{selected.country}</span><span className="rounded bg-[#213a50] px-2 py-1">{selected.category}</span><span className="rounded bg-[#213a50] px-2 py-1">{live?'Unverified report':selected.severity+' severity'}</span></div><p className="text-sm text-slate-200">{selected.summary}</p><p className="text-xs muted">Coordinates: {selected.lat.toFixed(2)}°, {selected.lng.toFixed(2)}°</p>{live&&'evidence' in selected?<div className="text-xs space-y-1"><p className="text-amber-300">Reported only · Approximate country location · Not independently verified</p>{(selected as AttributedIncident).evidence.map(e=><a key={e.url} className="accent underline block break-all" href={e.url} target="_blank" rel="noopener noreferrer">Original reporting: {e.publisher} ↗</a>)}</div>:<p className="text-xs text-amber-300">Source: {selected.source}. Fictional demonstration record; not verified intelligence.</p>}</div>:<p className="muted text-sm">Click a globe marker or intelligence feed entry to open its dossier.</p>}</div><div className="rounded-lg border border-[#2b3b50] bg-[#0a1423] p-3 space-y-2"><label htmlFor="atlas-country" className="block text-xs accent font-semibold">COUNTRY INTELLIGENCE</label><select id="atlas-country" className="w-full rounded-md border border-[#2b3b50] bg-[#101f32] px-3 py-2 text-sm text-slate-100" value={country?.name??''} onChange={e=>{const match=countries.find(c=>c.name===e.target.value)??null;setFocusCountryWorkspace(false);setCountry(match);setSelected(null)}}><option value="">Select a country...</option>{countries.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select><p className="text-[11px] muted">Select a country here or click a highlighted country on the globe.</p></div>{country&&<a href="#country-workspace" className="block rounded-xl border border-cyan-600 bg-[#10293b] p-4"><strong className="accent">{country.name} workspace ↓</strong><p className="text-xs muted mt-1">Elections · News · Energy assets · Sanctions · Market exposure</p></a>}<CountryOutlook country={country?.name ?? null}/><p className="text-xs font-semibold muted">{live ? 'Attributed reports' : 'Demo scenarios'}</p><div className="overflow-auto max-h-[450px] space-y-2">{filtered.length===0?<p className="muted text-sm py-6">No matching records.</p>:filtered.map(e=><button key={e.id} onClick={()=>setSelected(e)} className={`w-full text-left p-3 rounded-lg border transition hover:border-cyan-600 ${selected?.id===e.id?'border-cyan-500 bg-[#142a3c]':'border-[#25364c] bg-[#0b1727]'}`}><div className="flex justify-between gap-2"><span className="text-xs accent">{e.country} · {e.category}</span><span className={`text-[11px] ${e.severity==='High'?'text-red-400':e.severity==='Medium'?'text-amber-300':'text-green-400'}`}>{live?'Reported':e.severity}</span></div><p className="font-medium text-sm mt-2">{e.title}</p><p className="muted text-xs mt-1 line-clamp-2">{e.summary}</p></button>)}</div></div></section>{country&&<CountryHub key={country.name} country={country} onCountryChange={setCountry}/>}<section className="panel p-3 text-xs space-y-2"><label className="flex items-center gap-2"><input type="checkbox" checked={demoRouteEnabled} onChange={e=>{setDemoRouteEnabled(e.target.checked);if(e.target.checked)setInfrastructureEnabled(true)}}/> Show synthetic GeoJSON pipeline for visual testing</label><p className="text-amber-300">DEMO ONLY — invented route geometry, not a real pipeline. Enable infrastructure to see the line on the globe.</p></section><InfrastructurePanel enabled={infrastructureEnabled} onEnabledChange={setInfrastructureEnabled} selected={selectedAsset} onSelect={a=>setSelectedAsset(selectedAsset?.id===a.id?null:a)} onVisibleChange={setVisibleAssets}/><div id="markets" className="scroll-mt-28"><MarketsTerminal/></div><div id="intelligence" className="scroll-mt-28"><SourceMonitor selectedCountry={country?.name}/></div><LiveNews/><footer className="muted text-xs pb-4">ATLAS · Created by Luca Guerzoni · Demo incidents are synthetic; attributed news reports are unverified and use approximate country locations.</footer></main></div>}

type Outlook = {
  topic: string;
  title: string;
  evidence: string;
  baseCase: string;
  alternative: string;
  signals: string[];
  sources: { label: string; href: string }[];
};

const gasReview = {
  label: 'IEA · Global Gas Security Review 2026',
  href: 'https://www.iea.org/reports/global-gas-security-review-2026/executive-summary',
};
const shipping = {
  label: 'UNCTAD · Review of Maritime Transport',
  href: 'https://digitallibrary.un.org/record/4130629',
};
const trade = { label: 'IMF · PortWatch', href: 'https://portwatch.imf.org/' };

const outlooks: Record<string, Outlook> = {
  Algeria: {
    topic: 'Gas exports',
    title: 'Algerian gas remains important to Southern Europe',
    evidence: 'The EIA documents established pipeline exports to Europe and two operating LNG terminals. Domestic consumption also competes for available gas.',
    baseCase: 'Existing contracts and routes remain the main source of Algerian supply to Southern Europe. Expect limited room for an immediate jump in exports.',
    alternative: 'A sustained rise in Mediterranean deliveries would loosen the regional gas balance. A decline during a tight European winter would raise demand for replacement cargoes.',
    signals: ['Reported deliveries to Italy and Spain', 'Sonatrach production and export updates', 'European gas storage relative to seasonal norms'],
    sources: [{ label: 'EIA · Algeria country analysis', href: 'https://www.eia.gov/international/analysis/country/DZA/' }, gasReview],
  },
  Qatar: {
    topic: 'LNG markets',
    title: 'A sustained LNG recovery would ease spot-market pressure',
    evidence: 'The IEA reported that combined Qatari and UAE LNG loadings fell by more than 60 bcm year on year from March through October 2026.',
    baseCase: 'Buyers keep a premium on dependable near-term cargoes until export volumes recover over several reporting periods.',
    alternative: 'A sustained recovery would ease competition between European and Asian buyers. A slower recovery, combined with colder weather, would keep the market tight.',
    signals: ['Aggregate LNG export volumes', 'European storage withdrawals', 'The price gap between TTF and JKM'],
    sources: [gasReview],
  },
  Russia: {
    topic: 'Gas trade policy',
    title: 'The EU’s January LNG deadline is the next policy test',
    evidence: 'The Council’s published timeline puts the long-term Russian LNG import prohibition at January 1, 2027.',
    baseCase: 'The EU proceeds on the published schedule, increasing attention to replacement supply and compliance across winter procurement.',
    alternative: 'An official change to implementation or a faster shift toward alternative supply would change the timing of Europe’s exposure.',
    signals: ['European Commission and Council implementation updates', 'EU monthly LNG imports by origin', 'TTF winter prices and storage withdrawals'],
    sources: [{ label: 'EU Council · Ending Russian energy imports', href: 'https://www.consilium.europa.eu/en/policies/ending-russian-energy-imports/' }],
  },
  Ukraine: {
    topic: 'Winter electricity',
    title: 'Cold weather is the near-term test for electricity supply',
    evidence: 'The IEA’s 2026–27 winter assessment documents expanded distributed generation and storage alongside continuing risks of power shortages.',
    baseCase: 'Electricity supply remains sensitive to winter demand. Imports and distributed generation help cover shortfalls, while demand reduction remains important during colder periods.',
    alternative: 'Milder weather and faster restoration reduce the need for emergency measures. Prolonged cold increases the chance of supply restrictions.',
    signals: ['National electricity demand and import totals', 'Published supply-restriction updates', 'Winter temperature outlooks'],
    sources: [{ label: 'IEA · Ukraine’s Energy Security 2026', href: 'https://www.iea.org/reports/ukraine-s-energy-security-2026' }],
  },
  Yemen: {
    topic: 'Red Sea shipping',
    title: 'Shipping costs can stay elevated while carriers divert',
    evidence: 'UNCTAD documents how Red Sea diversions increased sailing distances and made freight costs more volatile.',
    baseCase: 'Carriers resume regular Suez services cautiously. Expect Red Sea routing decisions to keep influencing shipping costs and transit times.',
    alternative: 'A sustained return to Suez services would shorten voyages and free vessel capacity. Renewed diversions would reverse part of that improvement.',
    signals: ['Weekly Suez transit totals', 'Public service advisories from major carriers', 'Asia–Europe container freight rates'],
    sources: [shipping, trade],
  },
  Egypt: {
    topic: 'Canal trade and revenues',
    title: 'A Suez recovery matters more if it lasts',
    evidence: 'UNCTAD documents the shift toward longer voyages around southern Africa. IMF PortWatch tracks trade and transit activity.',
    baseCase: 'Canal traffic and revenues remain sensitive to carriers’ willingness to restore scheduled services. A short rebound is weaker evidence than a sustained return.',
    alternative: 'Several weeks of higher transit volumes would support a stronger revenue outlook. An early rebound followed by new diversions would delay it.',
    signals: ['Monthly Suez Canal Authority traffic and revenue releases', 'Weekly IMF transit counts', 'Announcements of restored liner services'],
    sources: [shipping, trade],
  },
  China: {
    topic: 'LNG demand',
    title: 'China’s LNG demand could strengthen if spot prices ease',
    evidence: 'The IEA’s 2026 review describes how expensive LNG reduced gas use in Asian importing markets.',
    baseCase: 'Chinese demand for incremental spot cargoes stays sensitive to prices and winter weather.',
    alternative: 'A colder winter combined with lower LNG prices would support stronger imports. High prices or milder weather would mute the rebound.',
    signals: ['Monthly Chinese LNG imports', 'JKM prices', 'Winter heating demand'],
    sources: [gasReview],
  },
  Iran: {
    topic: 'Oil exports',
    title: 'Iranian oil volumes remain a source of market uncertainty',
    evidence: 'The EIA identifies sanctions and underinvestment as long-running constraints on Iranian oil production.',
    baseCase: 'Iranian export volumes remain sensitive to enforcement changes. Treat isolated weekly estimates cautiously until confirmed by broader trade data.',
    alternative: 'A sustained decline in reported exports would tighten crude availability. A stable recovery in volumes would ease part of that risk.',
    signals: ['Official U.S. Treasury announcements', 'Monthly oil balances and trade estimates', 'Brent price response after major policy announcements'],
    sources: [{ label: 'EIA · Iran country analysis', href: 'https://www.eia.gov/international/analysis/country/IRN' }],
  },
  Brazil: {
    topic: 'Monetary policy',
    title: 'Inflation expectations shape the path for Selic',
    evidence: 'Brazil’s central bank says Copom weighs inflation expectations, economic activity and the balance of risks when setting Selic.',
    baseCase: 'Copom retains flexibility and signals its direction through the inflation outlook and meeting minutes.',
    alternative: 'A sustained decline in inflation expectations strengthens the case for easing. A renewed rise in expectations would delay it.',
    signals: ['Focus survey inflation expectations', 'Monthly IPCA inflation', 'Copom statements and minutes'],
    sources: [
      { label: 'Banco Central do Brasil · Copom', href: 'https://www.bcb.gov.br/en/monetarypolicy/committee' },
      { label: 'Banco Central do Brasil · Calendar', href: 'https://www.bcb.gov.br/en/about/bcb-calendar' },
    ],
  },
};

const featured = ['Russia', 'Algeria', 'Qatar'];
const reviewUntil = '2027-03-02T23:59:59-05:00';

function CountryOutlook({ country }: { country: string | null }) {
  const visible = country ? [country].filter(name => Object.hasOwn(outlooks, name)) : featured;
  const expired = new Date(reviewUntil).getTime() < Date.now();

  return (
    <section className="rounded-xl border border-[#2b3b50] bg-[#0a1423] p-3 space-y-3" aria-labelledby="country-outlook">
      <div>
        <h4 id="country-outlook" className="text-sm font-semibold text-cyan-300">Country Outlook</h4>
        <p className="muted text-xs mt-1">
          {expired ? 'Archived outlook' : '90-day outlook'} · Reviewed December 2, 2026
        </p>
      </div>
      {!visible.length && <p className="muted text-sm">No published outlook for {country}.</p>}
      {visible.map((name, index) => {
        const outlook = outlooks[name];
        return (
          <details key={name} open={index === 0} className="rounded-lg border border-[#26374b] bg-[#0b1727] p-3">
            <summary className="cursor-pointer text-sm font-semibold marker:text-cyan-400">
              <span className="text-xs text-cyan-300">{name} · {outlook.topic}</span>
              <span className="block mt-1">{outlook.title}</span>
            </summary>
            <dl className="mt-3 space-y-2 text-sm">
              <div><dt className="font-semibold">Evidence</dt><dd className="muted">{outlook.evidence}</dd></div>
              <div><dt className="font-semibold">Base case</dt><dd className="muted">{outlook.baseCase}</dd></div>
              <div><dt className="font-semibold">What could change it</dt><dd className="muted">{outlook.alternative}</dd></div>
              <div>
                <dt className="font-semibold">Indicators to watch</dt>
                <dd><ul className="muted list-disc pl-4">{outlook.signals.map(signal => <li key={signal}>{signal}</li>)}</ul></dd>
              </div>
            </dl>
            <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-3 text-xs">
              {outlook.sources.map(source => (
                <li key={source.href}><a href={source.href} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline">{source.label} ↗</a></li>
              ))}
            </ul>
          </details>
        );
      })}
    </section>
  );
}
