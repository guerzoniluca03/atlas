import {NextResponse} from 'next/server';
import {createMarketService} from '@/lib/marketData';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
const service=createMarketService();
export async function GET(){
 return NextResponse.json(await service.get(),{headers:{'Cache-Control':'no-store'}});
}
