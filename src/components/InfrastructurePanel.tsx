'use client';
import { useMemo, useState } from 'react';
import { infrastructureAssets, validateAsset, type InfrastructureAsset, type InfrastructureKind } from '@/data/infrastructure';

const kinds:InfrastructureKind[]=['Refinery','LNG terminal','Oil pipeline','Gas pipeline'];
export default function InfrastructurePanel({onSelect, selected, enabled, onEnabledChange, onVisibleChange}:{onSelect:(asset:InfrastructureAsset)=>void;selected:InfrastructureAsset|null;enabled:boolean;onEnabledChange:(value:boolean)=>void;onVisibleChange:(assets:InfrastructureAsset[])=>void}) {
 const [kind,setKind]=useState<'All'|InfrastructureKind>('All');
 const [search,setSearch]=useState('');
 const assets=useMemo(()=>infrastructureAssets.filter(validateAsset).filter(a=>(kind==='All'||a.kind===kind)&&`${a.name} ${a.country} ${a.operator??''}`.toLowerCase().includes(search.toLowerCase())),[kind,search]);
 // Filtered markers are controlled by the parent; this panel never invents coordinates.
 const changeKind=(next:'All'|InfrastructureKind)=>{setKind(next);onVisibleChange(infrastructureAssets.filter(validateAsset).filter(a=>(next==='All'||a.kind===next)&&`${a.name} ${a.country} ${a.operator??''}`.toLowerCase().includes(search.toLowerCase())))};
 const changeSearch=(next:string)=>{setSearch(next);onVisibleChange(infrastructureAssets.filter(validateAsset).filter(a=>(kind==='All'||a.kind===kind)&&`${a.name} ${a.country} ${a.operator??''}`.toLowerCase().includes(next.toLowerCase())))};
 return <section id="infrastructure" className="panel p-4 space-y-3" aria-label="Energy infrastructure">
 <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Global Energy Infrastructure</h3><p className="muted text-xs mt-1">Source-attributed facilities; status and location may change · v1.4 development</p></div><label className="text-xs flex items-center gap-2"><input type="checkbox" checked={enabled} onChange={e=>onEnabledChange(e.target.checked)}/> Show infrastructure markers</label></div>
 <div className="flex flex-wrap gap-2">{(['All',...kinds] as const).map(k=><button key={k} onClick={()=>changeKind(k)} className={`rounded-full border px-3 py-1.5 text-xs ${kind===k?'border-cyan-400 text-cyan-300':'border-[#2b3b50] muted'}`}>{k}</button>)}</div>
 <input className="w-full rounded-lg border border-[#2b3b50] bg-[#0a1423] p-3 text-sm" aria-label="Search energy infrastructure" placeholder="Search facility, operator, country…" value={search} onChange={e=>changeSearch(e.target.value)}/>
 <p className="muted text-xs">{assets.length} sourced assets · {assets.filter(a=>a.coordinates).length} mappable locations</p>
 {assets.length===0?<p className="rounded-lg border border-[#2b3b50] p-4 text-sm text-amber-200">Infrastructure data is being curated. No unverified facilities or guessed pipeline routes are displayed.</p>:<div className="grid gap-2 md:grid-cols-2">{assets.map(a=><button key={a.id} onClick={()=>onSelect(a)} className="text-left rounded-lg border border-[#2b3b50] p-3 hover:border-cyan-400"><strong>{a.name}</strong><p className="muted text-xs">{a.kind} · {a.country} · {a.status}</p></button>)}</div>}
 {selected&&<article className="rounded-lg border border-cyan-500/60 p-4 space-y-2"><div className="flex justify-between gap-2"><h4 className="font-semibold">{selected.name}</h4><button onClick={()=>onSelect(selected)} aria-label="Close asset dossier" className="text-xs muted">Close ×</button></div><p className="text-sm">{selected.kind} · {selected.country} · {selected.status}</p><p className="text-sm">Operator: {selected.operator??'Not established'}</p><p className="muted text-xs">Location: {selected.coordinatePrecision} · Reviewed: {selected.lastReviewedAt??'Not reviewed'}</p>{selected.source.map(s=><a className="block text-xs accent underline" href={s.url} key={s.url} target="_blank" rel="noopener noreferrer">{s.label} ↗</a>)}</article>}
 </section>
}
