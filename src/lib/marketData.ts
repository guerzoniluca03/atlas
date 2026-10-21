export type Point = {date:string;price:number};
export type Market = {
 id:string;name:string;unit:string;seriesCode:string;source:string;sourceUrl:string;
 points:Point[];lastDate?:string;lastPrice?:number;change?:number;weekChange?:number;
 fetchedAt?:string;stale?:boolean;error?:string;
};
type Series={id:string;name:string;unit:string;code:string;eiaUrl:string;title:string};
export const marketSeries:Series[]=[
 {id:'brent',name:'Brent crude spot',unit:'USD/bbl',code:'DCOILBRENTEU',eiaUrl:'https://www.eia.gov/dnav/pet/hist/RBRTEd.htm',title:'Europe Brent Spot Price FOB'},
 {id:'wti',name:'WTI crude spot',unit:'USD/bbl',code:'DCOILWTICO',eiaUrl:'https://www.eia.gov/dnav/pet/hist/RWTCd.htm',title:'Cushing, OK WTI Spot Price FOB'},
 {id:'gas',name:'Henry Hub natural gas spot',unit:'USD/MMBtu',code:'DHHNGSP',eiaUrl:'https://www.eia.gov/dnav/ng/hist/RNGWHHDd.htm',title:'Henry Hub Natural Gas Spot Price'},
];
const DAY=86400000;
function text(html:string){return html.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/\s+/g,' ').trim()}
function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
function number(s:string){return /^-?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null}
function finish(points:Point[],now:number){
 const today=new Date(now).toISOString().slice(0,10),start=new Date(now-6*366*DAY).toISOString().slice(0,10);
 const unique=new Map<string,number>();
 for(const p of points){if(!validDate(p.date)||p.date>today||p.date<start)continue;
  if(unique.has(p.date)&&unique.get(p.date)!==p.price)throw Error('Conflicting observations for the same date');
  unique.set(p.date,p.price);
 }
 const result=[...unique].sort(([a],[b])=>a.localeCompare(b)).map(([date,price])=>({date,price}));
 if(!result.length)throw Error('No valid dated observations in the requested history');
 return result;
}
/** EIA publishes daily values as five weekday cells; preserve empty holiday cells. */
export function parseEIA(html:string,expectedTitle:string,unit:string,now=Date.now()):Point[]{
 const tables=[...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)].map(m=>m[0]);
 const summary=(t:string)=>t.match(/<table\b[^>]*summary=["']([^"']*)["']/i)?.[1]||'';
 const table=tables.find(t=>summary(t).includes(expectedTitle)&&text(t).includes('Week Of'));
 if(!table)throw Error('EIA returned an unexpected page instead of the requested daily table');
 const expectedUnit=unit==='USD/bbl'?'Dollars per Barrel':'Dollars per Million Btu';
 if(!summary(table).includes(expectedUnit))throw Error('EIA benchmark units did not match');
 const headers=[...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(m=>text(m[1]));
 if(headers.join('|')!=='Week Of|Mon|Tue|Wed|Thu|Fri')throw Error('EIA daily table columns changed');
 const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];const points:Point[]=[];
 for(const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>text(m[1]));
  const week=cells[0]?.match(/^(\d{4}) ([A-Za-z]{3})-\s*(\d{1,2}) to [A-Za-z]{3}-\s*\d{1,2}$/);
  if(!week)continue;
  if(cells.length!==6)throw Error('EIA daily observation row has unexpected columns');
  const month=months.indexOf(week[2]);const date=`${week[1]}-${String(month+1).padStart(2,'0')}-${week[3].padStart(2,'0')}`;
  if(month<0||!validDate(date)||new Date(date+'T00:00:00Z').getUTCDay()!==1)throw Error('EIA week date is invalid');
  cells.slice(1).forEach((raw,i)=>{if(['','-','--','NA','W'].includes(raw))return;
   const price=number(raw);if(price===null)throw Error('EIA daily value is not numeric');
   points.push({date:new Date(Date.parse(date+'T00:00:00Z')+i*DAY).toISOString().slice(0,10),price});
  });
 }
 return finish(points,now);
}
export function parseFRED(csv:string,code:string,contentType:string,now=Date.now()):Point[]{
 if(/html|json/i.test(contentType)||/^\s*</.test(csv))throw Error('FRED returned a webpage or maintenance response, not CSV');
 const rows=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(r=>r.split(',').map(c=>c.trim().replace(/^"|"$/g,'')));
 if(rows[0]?.length!==2||!['DATE','observation_date'].includes(rows[0][0])||rows[0][1]!==code)throw Error('FRED CSV headers do not match the requested series');
 const points:Point[]=[];
 for(const row of rows.slice(1)){
  if(row.length!==2)throw Error('FRED CSV row has unexpected columns');
  if(!validDate(row[0]))throw Error('FRED returned an invalid observation date');
  if(['','.','NA'].includes(row[1]))continue;
  const price=number(row[1]);if(price===null)throw Error('FRED returned an invalid numeric observation');
  points.push({date:row[0],price});
 }
 return finish(points,now);
}
function summarize(base:Market,points:Point[],at:number):Market{
 const last=points[points.length-1],prior=points[points.length-2];
 const week=[...points].reverse().find(p=>Date.parse(p.date+'T00:00:00Z')<=Date.parse(last.date+'T00:00:00Z')-7*DAY);
 return {...base,points,lastDate:last.date,lastPrice:last.price,fetchedAt:new Date(at).toISOString(),stale:false,
  change:prior&&prior.price!==0?100*(last.price-prior.price)/Math.abs(prior.price):undefined,
  weekChange:week&&week.price!==0?100*(last.price-week.price)/Math.abs(week.price):undefined};
}
export async function loadMarket(s:Series,fetcher:typeof fetch=fetch,now=Date.now()):Promise<Market>{
 const base:Market={id:s.id,name:s.name,unit:s.unit,seriesCode:s.code,source:'U.S. EIA daily spot-price history',sourceUrl:s.eiaUrl,points:[]};
 let eiaError='';
 try{
  const res=await fetcher(s.eiaUrl,{cache:'no-store',signal:AbortSignal.timeout(9000),headers:{Accept:'text/html'}});
  if(!res.ok)throw Error(`HTTP ${res.status}`);
  const points=parseEIA(await res.text(),s.title,s.unit,now);
  return summarize(base,points,now);
 }catch(e){eiaError=e instanceof Error?e.message:'Request failed'}
 try{
  const start=new Date(now-6*366*DAY).toISOString().slice(0,10);
  const url=`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${s.code}&cosd=${start}`;
  const res=await fetcher(url,{cache:'no-store',signal:AbortSignal.timeout(9000),headers:{Accept:'text/csv'}});
  if(!res.ok)throw Error(`HTTP ${res.status}`);
  const points=parseFRED(await res.text(),s.code,res.headers.get('content-type')||'',now);
  return summarize({...base,source:'EIA-originated observations via FRED CSV',sourceUrl:`https://fred.stlouisfed.org/series/${s.code}`},points,now);
 }catch(e){return {...base,error:`Price history unavailable. EIA: ${eiaError}. FRED: ${e instanceof Error?e.message:'Request failed'}.`}}
}
/** Cache and last-good data are per warm server instance, not durable storage. */
export function createMarketService(fetcher:typeof fetch=fetch,clock:()=>number=Date.now){
 let cache:{at:number;markets:Market[];success:boolean}|null=null;
 let pending:Promise<void>|null=null;
 return {async get(){
  if(!cache||clock()-cache.at>=(cache.success?30*60*1000:30*1000)){
   if(!pending)pending=(async()=>{
    const latest=await Promise.all(marketSeries.map(s=>loadMarket(s,fetcher,clock())));
    const previous=cache?.markets||[];
    cache={at:clock(),success:latest.every(m=>m.points.length>0),markets:latest.map(m=>{
     if(m.points.length)return m;
     const old=previous.find(p=>p.id===m.id&&p.points.length);
     return old?{...old,stale:true,error:`Latest refresh failed; showing previously retrieved observations. ${m.error}`} : m;
    })};
   })().finally(()=>{pending=null});
   await pending;
  }
  const current=cache!;
  return {markets:current.markets,retrievedAt:new Date(current.at).toISOString(),retryAfter:new Date(current.at+(current.success?30*60*1000:30*1000)).toISOString(),
   disclaimer:'Historical published spot observations, not live exchange quotes or futures. Observation and retrieval dates differ.'};
 }};
}
