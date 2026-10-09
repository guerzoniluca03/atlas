export type Topic = 'Conflict'|'Energy'|'Sanctions'|'Maritime';
export type FeedItem = {title:string;url:string;source:string;sourceType:'Official'|'News';publishedAt:string;summary:string};
export type RankedItem = FeedItem & {topics:Topic[];score:number;reason:string;countries:string[];related:FeedItem[]};
const rules: Record<Topic,Array<[RegExp,number]>> = {
  Conflict: [[/\b(airstrikes?|missile strikes?|armed clashes?|military offensive|invasion|ceasefire|bombardment|drone attacks?)\b/i,5],[/\b(war|troops|military|combat|killed|security forces|explosion|attacks?)\b/i,2]],
  Energy: [[/\b(crude oil|oil prices?|oil production|oil exports?|natural gas|liquefied natural gas|lng|refiner(?:y|ies)|pipeline|electricity grid|power plant|energy infrastructure|fuel prices?|opec|brent|wti|henry hub|hydrocarbon|petroleum|energy expenditures?)\b/i,5],[/\b(oil|gas|energy|electricity|fuel|tanker|nuclear power|solar|wind farm)\b/i,2]],
  Sanctions: [[/\b(sanctions?|asset freeze|blacklist|export controls?|trade embargo|ofac|restricted entities|designation)\b/i,5],[/\b(tariffs?|trade restrictions?|penalties|enforcement)\b/i,2]],
  Maritime: [[/\b(shipping lanes?|maritime security|strait of hormuz|bab el.mandeb|red sea|oil tanker|cargo ship|naval blockade|vessel attack|port disruption|shipping disruption)\b/i,5],[/\b(tanker|vessel|shipping|naval|port|maritime|freighter)\b/i,2]]
};
const aliases: Record<string,string[]> = {Ukraine:['ukraine','ukrainian','kyiv'],Russia:['russia','russian','moscow'],Iran:['iran','iranian','tehran'],China:['china','chinese','beijing'],Yemen:['yemen','yemeni','houthi'],Algeria:['algeria','algerian'],Qatar:['qatar','qatari'],Egypt:['egypt','egyptian'], 'United States':['united states','u.s.','american','washington'],Italy:['italy','italian','rome'],Israel:['israel','israeli'], 'Saudi Arabia':['saudi arabia','saudi','riyadh']};
const STOP = new Set(['the','a','an','and','or','in','on','of','to','for','from','with','at','as','by','after','over','amid','says','say','new','latest','live','report','reports','its','is','are','has','have']);
function tokens(title:string):Set<string>{return new Set((title.toLowerCase().match(/[a-z]{3,}/g)||[]).filter(w=>!STOP.has(w)));}
function similarity(a:string,b:string){const x=tokens(a),y=tokens(b);if(!x.size||!y.size)return 0;const shared=[...x].filter(w=>y.has(w)).length;return shared/Math.min(x.size,y.size);}
export function classify(item:FeedItem):RankedItem{
 const title=item.title||'',summary=item.summary||'';
 const values=(Object.keys(rules) as Topic[]).map(topic=>{
   const strength=rules[topic].reduce((n,[regex,weight])=>n+(regex.test(title)?weight:0)+(regex.test(summary)?Math.min(1,weight):0),0);
   return {topic,strength};
 });
 const topics=values.filter(v=>v.strength>=3).map(v=>v.topic);
 const max=Math.max(0,...values.map(v=>v.strength));
 const score=topics.length?Math.min(99,Math.round(35+max*8+(topics.length>1?5:0))):0;
 const countries=Object.entries(aliases).filter(([,names])=>names.some(name=>new RegExp(`(^|[^a-z])${name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}([^a-z]|$)`,'i').test(`${title} ${summary}`))).map(([country])=>country);
 return {...item,topics,score,reason:topics.length?'Keyword-based topical relevance; not an event verification or severity rating':'No strong monitoring-topic match',countries,related:[]};
}
export function rankAndGroup(items:FeedItem[]):RankedItem[]{
 const ranked=items.map(classify).sort((a,b)=>b.score-a.score||(b.publishedAt||'').localeCompare(a.publishedAt||''));
 const out:RankedItem[]=[];
 for(const item of ranked){
   const duplicate=out.find(existing=>existing.source!==item.source && similarity(existing.title,item.title)>=0.82 && (!existing.publishedAt||!item.publishedAt||Math.abs(Date.parse(existing.publishedAt)-Date.parse(item.publishedAt))<=3*86400000));
   if(duplicate){duplicate.related.push(item);continue;}
   out.push(item);
 }
 return out;
}
