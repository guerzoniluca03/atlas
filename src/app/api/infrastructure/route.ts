import { NextResponse } from 'next/server';
import { normalizeGemDownload } from '@/data/normalizeGem';
export const revalidate=86400;
export async function GET() {
  const results=await Promise.allSettled((['terminals','pipelines'] as const).map(async dataset=>{
    const url='https://lngatlas.org/data/'+dataset+'.json';
    const response=await fetch(url,{next:{revalidate:86400},signal:AbortSignal.timeout(15000)});
    if(!response.ok) throw new Error(dataset+' dataset HTTP '+response.status);
    const data:unknown=await response.json();
    return {dataset,...normalizeGemDownload(data,dataset,new Date().toISOString().slice(0,10))};
  }));
  const loaded=results.filter((r):r is PromiseFulfilledResult<Awaited<ReturnType<typeof loadPlaceholder>>>=>r.status==='fulfilled').map(r=>r.value);
  if(!loaded.length)return NextResponse.json({error:'GEM datasets unavailable',assets:[],reports:[]},{status:503});
  return NextResponse.json({assets:loaded.flatMap(r=>r.assets),reports:loaded.map(r=>({dataset:r.dataset,total:r.total,accepted:r.assets.length,rejected:r.rejected.length,attribution:r.attribution})),partial:loaded.length!==2});
}
type loadPlaceholder=()=>Promise<{dataset:'terminals'|'pipelines';assets:ReturnType<typeof normalizeGemDownload>['assets'];rejected:ReturnType<typeof normalizeGemDownload>['rejected'];total:number;attribution:string}>;
