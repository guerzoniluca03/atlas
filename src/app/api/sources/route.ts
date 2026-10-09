import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

type Item = { title: string; url: string; source: string; sourceType: 'Official' | 'News'; publishedAt: string; summary: string };
type SourceStatus = { name: string; ok: boolean; count: number; note?: string };
type Snapshot = { items: Item[]; sources: SourceStatus[]; fetchedAt: string; expiresAt: number };

// RSS URLs are configurable because publishers can move, block or retire feeds.
const FEEDS = [
  { name: 'UN News', url: process.env.ATLAS_UN_RSS || 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', type: 'Official' as const },
  { name: 'U.S. EIA', url: process.env.ATLAS_EIA_RSS || 'https://www.eia.gov/rss/todayinenergy.xml', type: 'Official' as const },
  { name: 'BBC World', url: process.env.ATLAS_BBC_RSS || 'https://feeds.bbci.co.uk/news/world/rss.xml', type: 'News' as const },
];
const CACHE_MS = 30 * 60 * 1000;
const FAILURE_CACHE_MS = 5 * 60 * 1000;
let snapshot: Snapshot | null = null;
let inflight: Promise<Snapshot> | null = null;

function decode(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code: string) => {
      const n = code.toLowerCase().startsWith('x') ? parseInt(code.slice(1), 16) : parseInt(code, 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, entity => ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '}[entity] || entity))
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
function tag(block: string, name: string): string {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i').exec(block);
  return m ? decode(m[1]) : '';
}
function safeUrl(value: string): string | null {
  try { const u = new URL(value); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null; } catch { return null; }
}
function parseFeed(xml: string, source: typeof FEEDS[number]): Item[] {
  const blocks = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(m => m[1]);
  // Some providers publish Atom instead of RSS.
  if (!blocks.length) blocks.push(...[...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)].map(m => m[1]));
  return blocks.slice(0, 35).flatMap(block => {
    const title = tag(block, 'title');
    const atomHref = /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\/?\s*>/i.exec(block)?.[1] || '';
    const url = safeUrl(tag(block, 'link') || atomHref);
    if (!title || !url) return [];
    const rawDate = tag(block, 'pubDate') || tag(block, 'published') || tag(block, 'updated');
    const time = Date.parse(rawDate);
    return [{ title, url, source: source.name, sourceType: source.type,
      publishedAt: Number.isFinite(time) ? new Date(time).toISOString() : '',
      summary: (tag(block, 'description') || tag(block, 'summary')).slice(0, 320) }];
  });
}
async function retrieve(): Promise<Snapshot> {
  const results = await Promise.all(FEEDS.map(async source => {
    try {
      const response = await fetch(source.url, { cache: 'no-store', signal: AbortSignal.timeout(9000), headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();
      if (xml.length > 2_000_000) throw new Error('Feed too large');
      const items = parseFeed(xml, source);
      if (!items.length) throw new Error('No readable feed entries');
      return { items, status: { name: source.name, ok: true, count: items.length } as SourceStatus };
    } catch (e) {
      return { items: [] as Item[], status: { name: source.name, ok: false, count: 0, note: e instanceof Error ? e.message : 'Unavailable' } as SourceStatus };
    }
  }));
  const items = [...new Map(results.flatMap(r => r.items).map(item => [item.url, item])).values()]
    .sort((a,b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  const now = Date.now();
  // Keep previously successful articles if all feeds fail; mark them stale in the response.
  const previous = snapshot;
  const storedItems = items.length ? items : (previous?.items || []);
  const stored = { items: storedItems, sources: results.map(r => r.status), fetchedAt: items.length ? new Date(now).toISOString() : (previous?.fetchedAt || ''), expiresAt: now + (items.length ? CACHE_MS : FAILURE_CACHE_MS) };
  snapshot = stored;
  return stored;
}
export async function GET(_req: NextRequest) {
  const now = Date.now();
  if (!snapshot || now >= snapshot.expiresAt) {
    if (!inflight) inflight = retrieve().finally(() => { inflight = null; });
    await inflight;
  }
  const current = snapshot!;
  return NextResponse.json({ items: current.items, sources: current.sources, fetchedAt: current.fetchedAt,
    stale: !current.sources.some(s => s.ok), cached: current.expiresAt > now,
    note: 'Source items are published reports, not verified incidents. Source availability and relevance vary.' });
}
