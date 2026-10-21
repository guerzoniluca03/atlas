import assert from 'node:assert/strict';
import {parseEIA,parseFRED,marketSeries,loadMarket,createMarketService} from '../src/lib/marketData';
async function main(){
const now=Date.parse('2026-10-21T12:00:00Z');
function html(title:string,unit:string,week='2026 Oct-19 to Oct-23',values=['10','','12','NA','W']){
 return `<table summary="${title} (${unit==='USD/bbl'?'Dollars per Barrel':'Dollars per Million Btu'})"><tr>${['Week Of','Mon','Tue','Wed','Thu','Fri'].map(x=>`<th>${x}&nbsp;</th>`).join('')}</tr><tr><td>${week}</td>${values.map(v=>`<td>${v}</td>`).join('')}</tr></table>`;
}
const brent=marketSeries[0];
assert.deepEqual(parseEIA(html(brent.title,brent.unit),brent.title,brent.unit,now),[{date:'2026-10-19',price:10},{date:'2026-10-21',price:12}]);
assert.deepEqual(parseEIA(html(brent.title,brent.unit,'2025 Dec-29 to Jan- 2',['1','2','3','4','5']),brent.title,brent.unit,now).map(p=>p.date),['2025-12-29','2025-12-30','2025-12-31','2026-01-01','2026-01-02']);
assert.throws(()=>parseEIA('<html>Maintenance</html>',brent.title,brent.unit,now));
assert.throws(()=>parseEIA(html('Different benchmark',brent.unit),brent.title,brent.unit,now));
assert.throws(()=>parseEIA(html(brent.title,'USD/MMBtu'),brent.title,brent.unit,now));
assert.throws(()=>parseEIA(html(brent.title,brent.unit,'2026 Oct-20 to Oct-24'),brent.title,brent.unit,now));
assert.deepEqual(parseFRED('observation_date,DCOILWTICO\n2026-10-19,-37.63\n2026-10-20,0\n2026-10-21,.','DCOILWTICO','text/csv',now),[{date:'2026-10-19',price:-37.63},{date:'2026-10-20',price:0}]);
assert.throws(()=>parseFRED('<html>maintenance</html>',brent.code,'text/html',now));
assert.throws(()=>parseFRED('DATE,OTHER\n2026-10-20,15',brent.code,'text/csv',now));
assert.throws(()=>parseFRED('DATE,DCOILBRENTEU\n2026-02-30,15',brent.code,'text/csv',now));
assert.throws(()=>parseFRED('DATE,DCOILBRENTEU\n2026-10-20,15\n2026-10-20,16',brent.code,'text/csv',now));
const fallback:typeof fetch=async input=>String(input).includes('eia.gov')?new Response('<html>maintenance</html>',{headers:{'content-type':'text/html'}}):new Response('DATE,DCOILBRENTEU\n2026-10-20,15',{headers:{'content-type':'text/csv'}});
const result=await loadMarket(brent,fallback,now);assert.equal(result.lastPrice,15);assert.match(result.source,/FRED/);
let fail=false,calls=0,time=now;
const fetcher:typeof fetch=async input=>{calls++;if(fail)return new Response('maintenance',{status:503});const s=marketSeries.find(s=>s.eiaUrl===String(input))!;return new Response(html(s.title,s.unit),{headers:{'content-type':'text/html'}})};
const service=createMarketService(fetcher,()=>time);
const [a,b]=await Promise.all([service.get(),service.get()]);assert.equal(calls,3);assert.deepEqual(a,b);
assert.equal(a.markets.every(m=>m.points.length>0),true);
const fetchedAt=a.markets[0].fetchedAt;
fail=true;time+=31*60*1000;
const stale=await service.get();assert.equal(stale.markets.every(m=>m.stale),true);assert.equal(stale.markets[0].fetchedAt,fetchedAt);
const unavailable=createMarketService(async()=>new Response('<html>maintenance</html>',{headers:{'content-type':'text/html'}}),()=>time);
assert.equal((await unavailable.get()).markets.every(m=>!m.points.length&&m.error),true);
console.log('PASS: EIA dates/holiday gaps/units, negative and zero prices, FRED maintenance/header rejection, fallback, concurrent fetch, and stale last-good data.');

}
void main().catch(e=>{console.error(e);process.exitCode=1});
