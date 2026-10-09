import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Point = { date: string; price: number };
type Market = {
  id: string; name: string; unit: string; source: string; seriesCode: string;
  points: Point[]; lastDate?: string; lastPrice?: number;
  change?: number; weekChange?: number; error?: string;
};
type Series = { id: string; name: string; unit: string; code: string };

const series: Series[] = [
  { id: 'brent', name: 'Brent crude spot', unit: 'USD/bbl', code: 'DCOILBRENTEU' },
  { id: 'wti', name: 'WTI crude spot', unit: 'USD/bbl', code: 'DCOILWTICO' },
  { id: 'gas', name: 'Henry Hub natural gas spot', unit: 'USD/MMBtu', code: 'DHHNGSP' },
];

const SUCCESS_TTL = 30 * 60 * 1000;
const FAILURE_TTL = 5 * 60 * 1000;
let cache: { at: number; markets: Market[]; success: boolean } | null = null;
let pending: Promise<Market[]> | null = null;

function parsePoints(dates: unknown, values: unknown): Point[] {
  if (!Array.isArray(dates) || !Array.isArray(values)) return [];
  return dates.flatMap((date, i): Point[] => {
    const raw = values[i];
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    if (raw === null || raw === '' || raw === '.' || typeof raw === 'boolean') return [];
    const price = Number(raw);
    return Number.isFinite(price) && price > 0 ? [{ date, price }] : [];
  }).sort((a, b) => a.date.localeCompare(b.date)).slice(-1400);
}

async function fromDBnomics(code: string): Promise<Point[]> {
  const url = `https://api.db.nomics.world/v22/series/FRED/${encodeURIComponent(code)}?observations=1`;
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(9000), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`DBnomics HTTP ${res.status}`);
  const data: unknown = await res.json();
  const root = data as { series?: { docs?: Array<{ period?: unknown; value?: unknown }> } };
  const doc = root?.series?.docs?.[0];
  const points = parsePoints(doc?.period, doc?.value);
  if (!points.length) throw new Error('DBnomics returned no valid observations');
  return points;
}

async function fromFRED(code: string): Promise<Point[]> {
  const start = new Date();
  start.setUTCFullYear(start.getUTCFullYear() - 6);
  const cosd = start.toISOString().slice(0, 10);
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(code)}&cosd=${cosd}`;
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(9000), headers: { Accept: 'text/csv' } });
  if (!res.ok) throw new Error(`FRED HTTP ${res.status}`);
  const csv = await res.text();
  const rows = csv.trim().split(/\r?\n/).slice(1).map(row => row.trim().split(','));
  const points = parsePoints(rows.map(row => row[0]), rows.map(row => row[1]));
  if (!points.length) throw new Error('FRED returned no valid observations');
  return points;
}

async function load(s: Series): Promise<Market> {
  const base: Market = {
    id: s.id, name: s.name, unit: s.unit, seriesCode: s.code,
    source: 'FRED series via DBnomics', points: [],
  };
  let points: Point[];
  let source = base.source;
  try {
    points = await fromDBnomics(s.code);
  } catch (firstError) {
    try {
      points = await fromFRED(s.code);
      source = 'EIA-originated observations via FRED CSV';
    } catch (secondError) {
      const first = firstError instanceof Error ? firstError.message : 'Unknown error';
      const second = secondError instanceof Error ? secondError.message : 'Unknown error';
      return { ...base, error: `Both data sources unavailable (DBnomics: ${first}; FRED: ${second})` };
    }
  }
  const last = points[points.length - 1];
  const prior = points[points.length - 2];
  const target = Date.parse(`${last.date}T00:00:00Z`) - 7 * 86400000;
  const week = [...points].reverse().find(p => Date.parse(`${p.date}T00:00:00Z`) <= target);
  return {
    ...base, source, points, lastDate: last.date, lastPrice: last.price,
    change: prior ? 100 * (last.price / prior.price - 1) : undefined,
    weekChange: week ? 100 * (last.price / week.price - 1) : undefined,
  };
}

export async function GET() {
  const now = Date.now();
  const ttl = cache?.success ? SUCCESS_TTL : FAILURE_TTL;
  if (!cache || now - cache.at >= ttl) {
    if (!pending) {
      pending = Promise.all(series.map(load)).finally(() => { pending = null; });
    }
    const latest = await pending;
    const previous = cache?.markets || [];
    const markets = latest.map(m => {
      if (m.points.length) return m;
      const old = previous.find(p => p.id === m.id && p.points.length);
      return old ? { ...old, error: 'Showing previously retrieved observations; latest refresh failed.' } : m;
    });
    cache = { at: Date.now(), markets, success: latest.every(m => m.points.length > 0) };
  }
  return NextResponse.json({
    markets: cache.markets,
    retrievedAt: new Date(cache.at).toISOString(),
    disclaimer: 'Historical spot prices, not futures or live exchange quotes. Compare benchmark methodologies before interpreting spreads.',
  });
}
