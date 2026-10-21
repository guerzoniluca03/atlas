(function(root){
 'use strict';
 const KEY='atlas-event-desk-v1',VERSION=1,allowed=['events','calcs','chains','market','notes','theses','analysis'];
 const listeners=new Set();let state={};let writable=true;
 function clone(v){return JSON.parse(JSON.stringify(v))}
 function safe(v,depth=0){
  if(depth>30)throw Error('Data nesting is too deep.');
  if(typeof v==='number'&&!Number.isFinite(v))throw Error('Non-finite number.');
  if(Array.isArray(v)){if(v.length>20000)throw Error('Too many entries.');return v.map(x=>safe(x,depth+1))}
  if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v)){if(['__proto__','prototype','constructor'].includes(k))throw Error('Unsafe object key.');o[k]=safe(v[k],depth+1)}return o}
  if(typeof v==='string'&&/^\s*(?:javascript|data|vbscript):/i.test(v))throw Error('Unsafe link in imported data.');
  return v;
 }
 function validate(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Expected a JSON object.');
  if(raw.version!==undefined&&raw.version!==VERSION)throw Error('Unsupported backup version.');
  const data=safe(raw.collections||raw),out={};
  for(const name of Object.keys(data)){
   if(['version','exportedAt'].includes(name))continue;
   if(!allowed.includes(name))throw Error('Unknown collection: '+name);
   const docs=data[name];if(!docs||typeof docs!=='object'||Array.isArray(docs))throw Error('Each collection must map document IDs to objects.');
   out[name]={};for(const id of Object.keys(docs)){
    if(!/^[\w.-]{1,150}$/.test(id))throw Error('Invalid document ID.');
    const d=docs[id];if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Each document must be an object.');
    if(name==='calcs'){
     if(!Array.isArray(d.outcomes)||d.outcomes.length>5||!d.outcomes.every(o=>o&&Array.isArray(o.scen)&&o.scen.length<=50&&o.scen.every(s=>s&&typeof s.id==='string')))throw Error('Calculator outcomes are malformed.');
     if(d.spotOverride!==undefined&&d.spotOverride!==null&&(!Number.isFinite(+d.spotOverride)||+d.spotOverride<0))throw Error('Invalid spot override.');
    }
    if(name==='chains'){
     for(const side of [d.c,d.p,d.back?.c,d.back?.p])if(side!==undefined&&(!Array.isArray(side)||side.length>2000||!side.every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isFinite)&&r[0]>0&&r[1]>=0&&r[2]>=r[1])))throw Error('Option quotes require [strike, bid, ask] with 0 ≤ bid ≤ ask.');
    }
    out[name][id]=d;
   }
  }return out;
 }
 function notify(){for(const f of listeners){try{f()}catch(e){console.error('Event Desk render error',e)}}}
 function persist(next){if(!writable)throw Error('Browser storage is unavailable. Export your work before leaving.');root.localStorage.setItem(KEY,JSON.stringify(next));state=next;notify()}
 try{const raw=root.localStorage.getItem(KEY);if(raw)state=validate(JSON.parse(raw));root.localStorage.setItem(KEY,JSON.stringify(state))}catch(e){writable=false;console.error('Event Desk local storage unavailable',e)}
 function doc(path){const [name,id,...rest]=path.split('/');if(!allowed.includes(name)||!id||['__proto__','prototype','constructor'].includes(id)||rest.length)throw Error('Invalid document path');return{
  onSnapshot(cb){const f=()=>cb({id,exists:!!state[name]?.[id],data:()=>clone(state[name]?.[id])});listeners.add(f);queueMicrotask(f);return()=>listeners.delete(f)},
  async set(body){const next=clone(state);next[name]=next[name]||{};next[name][id]=safe(body);persist(next)},
  async update(patch){if(!state[name]?.[id])throw Error('Document missing');const next=clone(state);Object.assign(next[name][id],safe(patch));persist(next)},
  async delete(){const next=clone(state);delete (next[name]||{})[id];persist(next)}
 }}
 const db={doc,collection(name){if(!allowed.includes(name))throw Error('Unknown collection');return{onSnapshot(cb){const f=()=>cb({docs:Object.entries(state[name]||{}).map(([id,d])=>({id,data:()=>clone(d)})),metadata:{hasPendingWrites:true}});listeners.add(f);queueMicrotask(f);return()=>listeners.delete(f)}}}};
 root.AtlasDesk={
  use:async name=>name==='db'?db:name==='user'?{me:async()=>({id:'local-browser',name:'this browser only'}),can:async()=>writable,profiles:async()=>({})}:null,
  exportData:()=>({version:VERSION,exportedAt:new Date().toISOString(),collections:clone(state)}),
  importData(raw){const data=validate(raw),next=clone(state);for(const [c,docs] of Object.entries(data))next[c]={...(next[c]||{}),...docs};persist(next)},
  validate,
  writable:()=>writable
 };
 if(root.addEventListener)root.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{state=validate(JSON.parse(e.newValue));notify()}catch(err){console.error(err)}}});
})(typeof window!=='undefined'?window:globalThis);
