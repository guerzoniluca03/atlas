import {classify,type FeedItem,type RankedItem} from './intelligence';

// Conservative lexical associations; these do not establish verified event locations.
const names:Record<string,string[]> = {
  Iran:['Iran','Iranian','Tehran'], Russia:['Russia','Russian','Moscow'],
  Ukraine:['Ukraine','Ukrainian','Kyiv'], Yemen:['Yemen','Yemeni','Houthi'],
  'Saudi Arabia':['Saudi Arabia','Saudi','Riyadh'], Qatar:['Qatar','Qatari','Doha'],
  Algeria:['Algeria','Algerian','Algiers'], China:['China','Chinese','Beijing'],
  'United States':['United States','U.S.','American','Washington'],
  Israel:['Israel','Israeli'], Egypt:['Egypt','Egyptian','Cairo'],
  Italy:['Italy','Italian','Rome']
};
const escapeRx=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function hits(text:string,words:string[]){return words.some(word=>new RegExp(`(^|[^a-z])${escapeRx(word)}([^a-z]|$)`,'i').test(text));}
export type Association='headline mention'|'summary-only mention'|'none';
export function countryAssociation(item:FeedItem,country:string):Association{
 const words=names[country]||[country];
 if(hits(item.title||'',words))return 'headline mention';
 if(hits(item.summary||'',words))return 'summary-only mention';
 return 'none';
}
export function relevantCountryStories(items:FeedItem[],country:string,minimumScore=35):Array<RankedItem&{association:Association}>{
 return items.map(item=>{
  const ranked=classify(item);
  return {...ranked,association:countryAssociation(item,country)};
 }).filter(item=>item.score>=minimumScore&&item.association!=='none')
 .sort((a,b)=> (a.association==='headline mention'?0:1)-(b.association==='headline mention'?0:1)||b.score-a.score||(b.publishedAt||'').localeCompare(a.publishedAt||''));
}
