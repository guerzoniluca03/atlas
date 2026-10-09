import {NextResponse} from 'next/server';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Point={date:string;price:number};
type Market={id:string;name:string;unit:string;source:string;seriesCode:string;points:Point[];lastDate?:string;lastPrice?:number;change?:number;weekChange?:number;error?:string};
const series=[{id:'brent',name:'Brent crude spot',unit:'USD/bbl',code:'DCOILBRENTEU'},{id:'wti',name:'WTI crude spot',unit:'USD/bbl',code:'DCOILWTICO'},{id:'gas',name:'Henry Hub natural gas spot',unit:'USD/MMBtu',code:'DHHNGSP'}];
let cache:{at:number;markets:Market[]}|null=null;let pending:Promise<Market[]>|null=null;
async function load(s:typeof series[number]):Promise<Market>{
 const base:Market={id:s.id,name:s.name,unit:s.unit,seriesCode:s.code,source:'EIA-originated observations via FRED CSV',points:[]};
 try{const res=await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${s.code}`,{cache:'no-store',headers:{Accept:'text/csv','User-Agent':'AtlasMarkets/0.9'},signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error(`FRED HTTP ${res.status}`);
 const text=await res.text();const points=text.split(/\r?\n/).slice(1).map(line=>{const [date,raw]=line.trim().split(',');return {date,price:Number(raw)}}).filter(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(p.price)&&p.price>0).sort((a,b)=>a.date.localeCompare(b.date)).slice(-1400);
 if(!points.length)throw Error('No valid observations');const last=points[points.length-1],prior=points[points.length-2];const target=Date.parse(last.date+'T00:00:00Z')-7*86400000;const week=[...points].reverse().find(p=>Date.parse(p.date+'T00:00:00Z')<=target);
 return {...base,points,lastDate:last.date,lastPrice:last.price,change:prior?100*(last.price/prior.price-1):undefined,weekChange:week?100*(last.price/week.price-1):undefined};
 }catch(e){return {...base,error:e instanceof Error?e.message:'Unavailable'}}
}
export async function GET(){const now=Date.now();if(!cache||now-cache.at>=30*60*1000){if(!pending)pending=Promise.all(series.map(load)).finally(()=>{pending=null});const next=await pending;if(next.some(m=>m.points.length))cache={at:Date.now(),markets:next};else if(!cache)cache={at:Date.now(),markets:next};}
 return NextResponse.json({markets:cache.markets,retrievedAt:new Date(cache.at).toISOString(),disclaimer:'Historical spot prices, not futures or live exchange quotes. Compare benchmark methodologies before interpreting spreads.'});}
