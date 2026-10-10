import type { InfrastructureAsset } from './infrastructure';
import { validateAsset } from './infrastructure';

type Row = Record<string, unknown>;
const asText = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const pick = (r: Row, ...keys: string[]) => keys.map(k => r[k]).find(v => v !== null && v !== undefined && v !== '') ?? null;
const numeric = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const status = (v: unknown): InfrastructureAsset['status'] => {
  const s = asText(v).toLowerCase();
  if (s === 'operating' || s === 'operational') return 'operating';
  if (s.includes('construction')) return 'under-construction';
  if (s === 'proposed' || s === 'planned' || s === 'pre-construction') return 'planned';
  return 'unknown';
};
const location = (r: Row) => {
  const lat = numeric(pick(r,'latitude','lat','Latitude','Latitude (degrees)'));
  const lng = numeric(pick(r,'longitude','lon','lng','Longitude','Longitude (degrees)'));
  return lat !== null && lng !== null && Math.abs(lat)<=90 && Math.abs(lng)<=180 ? {lat,lng} : null;
};
const https = (v: unknown, fallback: string) => {
  const s=asText(v);
  try { if (new URL(s).protocol==='https:') return s; } catch { /* use dataset */ }
  return fallback;
};
const rowsFrom = (data: unknown): Row[] => {
  if (Array.isArray(data)) return data.filter((v): v is Row => Boolean(v) && typeof v==='object' && !Array.isArray(v));
  if (!data || typeof data !== 'object') return [];
  const d=data as Row;
  for (const key of ['assets','rows','data','terminals','pipelines','records','items']) {
    if (Array.isArray(d[key])) return rowsFrom(d[key]);
  }
  return [];
};
/** Normalizes downloadable LNG Atlas/GEM records without guessing missing coordinates or ownership. */
export function normalizeGemDownload(data: unknown, dataset: 'terminals'|'pipelines', retrievedAt: string) {
  const url='https://lngatlas.org/data/'+dataset+'.json';
  const rows=rowsFrom(data);
  const assets: InfrastructureAsset[]=[];
  const rejected: {index:number;reason:string}[]=[];
  rows.forEach((row,index)=>{
    const name=asText(pick(row,'name','terminal_name','pipeline_name','project_name','Name','Terminal','Pipeline'));
    const country=asText(pick(row,'country','countries','Country','country_name'));
    const originalId=asText(pick(row,'id','gem_id','gemId','project_id','terminal_id','pipeline_id','slug')) || name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    if (!name || !country) { rejected.push({index,reason:'Missing name or country'}); return; }
    const coordinates=location(row);
    const kind: InfrastructureAsset['kind'] = dataset==='pipelines' ? 'Gas pipeline' : /import/i.test(asText(pick(row,'type','terminal_type','import_export','direction'))) ? 'LNG import terminal' : 'LNG terminal';
    const cap = numeric(pick(row,'capacity_mtpa_operating','operating_capacity_mtpa','capacity_mtpa','operating_mtpa'));
    const capacity = dataset==='terminals' && cap!==null && cap>=0 ? {value:cap,unit:'mtpa' as const} : undefined;
    const sourceUrl=https(pick(row,'url','source_url','gem_url'),url);
    const asset: InfrastructureAsset={
      id:'gem-'+dataset+':'+originalId,name,kind,country,
      operator:asText(pick(row,'operator','operators','Operator'))||null,
      owner:asText(pick(row,'owner','owners','Owner'))||null,
      capacity,
      coordinates: dataset==='pipelines'?null:coordinates,
      coordinatePrecision: dataset==='pipelines'||!coordinates?'route-unknown':'approximate',
      status:status(pick(row,'status','Status')),
      source:[{label:'Global Energy Monitor GGIT via LNG Atlas ('+(dataset==='terminals'?'September 2025':'November 2025')+')',url:sourceUrl,accessedAt:retrievedAt}],
      lastReviewedAt:null
    };
    if (!validateAsset(asset)) {rejected.push({index,reason:'Failed Atlas validation'});return;}
    assets.push(asset);
  });
  return {assets,rejected,total:rows.length,attribution:'Global Gas Infrastructure Tracker, Global Energy Monitor, '+(dataset==='terminals'?'September 2025':'November 2025')};
}
