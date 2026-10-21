'use client';
import Link from 'next/link';
import {useEffect,useMemo,useState} from 'react';
import {type FeedItem} from '@/lib/intelligence';
import {relevantCountryStories} from '@/lib/countryAttribution';

type Point={date:string;price:number};
type Market={id:string;name:string;unit:string;lastPrice?:number;lastDate?:string;points:Point[];error?:string};
type MarketResponse={markets:Market[];retrievedAt:string};
type SourceResponse={items:FeedItem[];fetchedAt:string;stale:boolean};
const exposure:Record<string,{summary:string;indicators:string[];channels:string[]}>= {
 Brazil:{summary:'Possible election, Petrobras governance, mining and currency transmission channels. Use the linked tracker for dated company-level research.',indicators:['brent','wti'],channels:['Petrobras capital spending and payouts','Fuel distribution competition','Mining approvals','BRL and fiscal expectations']},
 Iran:{summary:'Potential oil-export, sanctions and Gulf shipping transmission channels. This is a research framework, not a measured exposure.',indicators:['brent','wti'],channels:['Oil supply and export restrictions','Strait of Hormuz shipping','Sanctions and insurance']},
 Russia:{summary:'Potential crude supply, sanctions and European energy-market transmission channels.',indicators:['brent','wti','gas'],channels:['Oil export restrictions','Refining and shipping','Sanctions compliance']},
 Ukraine:{summary:'Potential European energy infrastructure and regional security transmission channels.',indicators:['brent','gas'],channels:['Energy infrastructure','Regional transport disruptions']},
 Yemen:{summary:'Potential Red Sea and Bab el-Mandeb shipping disruptions; global price effects are not assumed.',indicators:['brent','wti'],channels:['Red Sea shipping','Maritime insurance','Transit rerouting']},
 'Saudi Arabia':{summary:'Potential crude supply, OPEC policy and Gulf infrastructure transmission channels.',indicators:['brent','wti'],channels:['Oil production','Export infrastructure','OPEC decisions']},
 Qatar:{summary:'Potential LNG and Gulf maritime transmission channels; Henry Hub is a U.S. benchmark, not a Qatar LNG price.',indicators:['gas','brent'],channels:['LNG exports','Gulf shipping','Energy infrastructure']},
 Algeria:{summary:'Potential Mediterranean gas and oil export transmission channels; Henry Hub is not a European gas benchmark.',indicators:['gas','brent'],channels:['Gas exports','Oil exports','Mediterranean infrastructure']},
 China:{summary:'Potential energy demand, industrial activity and trade-policy transmission channels.',indicators:['brent','wti'],channels:['Crude demand','Industrial production','Trade restrictions']},
 'United States':{summary:'Domestic crude, natural gas, refining and sanctions-policy transmission channels.',indicators:['wti','gas','brent'],channels:['Oil and gas production','Refining','Sanctions policy']},
 Israel:{summary:'Potential regional security and Eastern Mediterranean energy transmission channels.',indicators:['brent','gas'],channels:['Regional security','Eastern Mediterranean energy']},
 Egypt:{summary:'Potential Suez Canal and regional gas infrastructure transmission channels.',indicators:['brent','gas'],channels:['Suez Canal traffic','Gas infrastructure']},
 Italy:{summary:'Potential Mediterranean energy imports and European regulatory transmission channels.',indicators:['brent','gas'],channels:['Oil imports','Gas imports','EU energy regulation']}
};
function pct(a:number,b:number){return b===0?null:(a/b-1)*100;}
export default function CountryWorkspace({country}:{country:string}){
 const [markets,setMarkets]=useState<MarketResponse|null>(null);
 const [sources,setSources]=useState<SourceResponse|null>(null);
 const [marketError,setMarketError]=useState('');const [sourceError,setSourceError]=useState('');
 useEffect(()=>{const controller=new AbortController();
  void Promise.allSettled([
   fetch('/api/markets',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json() as Promise<MarketResponse>}).then(d=>{if(!controller.signal.aborted)setMarkets(d)}).catch(e=>{if(!controller.signal.aborted)setMarketError(String(e))}),
   fetch('/api/sources',{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json() as Promise<SourceResponse>}).then(d=>{if(!controller.signal.aborted)setSources(d)}).catch(e=>{if(!controller.signal.aborted)setSourceError(String(e))})
  ]);return()=>controller.abort();},[]);
 const profile=exposure[country]||{summary:'No predefined market-exposure framework for this country. Indicators below are global benchmarks, not country-specific prices.',indicators:['brent','wti','gas'],channels:['Review source reporting','Assess possible transmission mechanisms']};
 const stories=useMemo(()=>relevantCountryStories(sources?.items||[],country).slice(0,5),[sources,country]);
 return <section className="panel p-4 md:p-5 space-y-4" aria-label={`${country} integrated intelligence workspace`}>
  <div><p className="text-xs tracking-widest text-cyan-300">ATLAS v1.0.1 · CONNECTED WORKSPACE</p><h3 className="text-xl font-semibold mt-1">{country} · Intelligence & Market Exposure</h3><p className="muted text-xs mt-1">Reporting and historical global benchmarks in one view · No causal inference or verified event attribution</p></div>
  {country==='Brazil'&&<Link href="/event-desk?country=Brazil&tab=tracker" className="block rounded-lg border border-cyan-600 bg-[#10293b] p-4 hover:border-cyan-300"><strong className="text-sm text-cyan-300">Brazil Election & EWZ Tracker ↗</strong><p className="text-xs text-slate-300 mt-1">Policies, company connections and possible stock effects · Snapshot 21 Oct 2026</p></Link>}<div className="rounded-lg border border-[#2b3b50] bg-[#0b1727] p-3"><h4 className="text-sm font-semibold text-cyan-300">Potential transmission channels</h4><p className="text-xs muted mt-2">{profile.summary}</p><div className="flex flex-wrap gap-2 mt-3">{profile.channels.map(c=><span key={c} className="rounded border border-[#2b3b50] px-2 py-1 text-xs">{c}</span>)}</div></div>
  <div><h4 className="font-semibold text-sm mb-2">Related global energy benchmarks</h4>{marketError&&<p className="text-xs text-amber-300">Market data unavailable: {marketError}</p>}{!markets&&!marketError&&<p className="text-xs muted">Loading benchmarks…</p>}
   <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">{(markets?.markets||[]).filter(m=>profile.indicators.includes(m.id)).map(m=>{const last=m.points[m.points.length-1];const prev=m.points[m.points.length-2];const change=last&&prev?pct(last.price,prev.price):null;return <div key={m.id} className="rounded-lg border border-[#2b3b50] bg-[#0b1727] p-3"><p className="text-xs text-cyan-300">{m.name}</p><p className="text-lg font-semibold mt-1">{m.lastPrice===undefined?'Unavailable':`${m.lastPrice.toFixed(2)} ${m.unit}`}</p><p className="text-xs muted">Observation {m.lastDate||'unavailable'}{change===null?'':` · ${change>=0?'+':''}${change.toFixed(2)}% vs prior`}</p>{m.error&&<p className="text-xs text-amber-300">{m.error}</p>}</div>})}</div>
   {(()=>{const b=markets?.markets.find(m=>m.id==='brent');const w=markets?.markets.find(m=>m.id==='wti');if(!b||!w||b.lastPrice===undefined||w.lastPrice===undefined)return null;const sameDate=b.lastDate&&b.lastDate===w.lastDate;const spread=b.lastPrice-w.lastPrice;return <p className="text-xs text-amber-300 mt-2">Market integrity: {sameDate?`Matched-date Brent–WTI spread ${spread.toFixed(2)} USD/bbl (${b.lastDate}).`:'Brent and WTI latest observation dates differ; do not compare their latest values as a same-day spread.'} {sameDate&&Math.abs(spread)>15?'Unusually wide spread; verify the original source observations, units, and benchmark definitions before analysis.':''}</p>})()}
   <p className="text-xs text-amber-300 mt-2">Global benchmark movements are not evidence that {country} caused a price change. Historical spot observations may be delayed or revised.</p>
  </div>
  <div><h4 className="font-semibold text-sm mb-2">Topically relevant reporting mentioning {country}</h4>{sourceError&&<p className="text-xs text-amber-300">Source feed unavailable: {sourceError}</p>}{!sources&&!sourceError&&<p className="text-xs muted">Loading reporting…</p>}{sources?.stale&&<p className="text-xs text-amber-300">Cached reporting; some feeds may be unavailable.</p>}
   <div className="space-y-2">{stories.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="block rounded-lg border border-[#2b3b50] bg-[#0b1727] p-3 hover:border-cyan-600"><p className="text-sm font-medium">{s.title}</p><p className="text-xs muted mt-1">{s.source} · {s.publishedAt?new Date(s.publishedAt).toLocaleDateString():'Date unavailable'} · Relevance {s.score}/99 · {s.association}</p><p className="text-xs text-cyan-300 mt-1">Read original ↗</p></a>)}{sources&&stories.length===0&&<p className="text-xs muted">No topically relevant reports matching this country in the current feeds. This is not evidence of no developments.</p>}</div>
   <p className="text-xs muted mt-2">Headline mentions are shown first; summary-only mentions are identified separately. Neither establishes event location, actor involvement or factual accuracy. Stories below the topical relevance threshold are excluded.</p>
  </div>
  <div className="rounded-lg border border-amber-800/50 bg-[#171c26] p-3 text-xs text-amber-200"><strong>Data integrity:</strong> Map incidents and country profile text remain synthetic demonstrations. RSS reporting is unverified. Energy benchmarks are historical spot prices, not futures. Large Brent–WTI spreads require independent verification before use. A spread over $15/bbl is flagged below as an investigation threshold, not proof of an error.</div>
 </section>;
}
