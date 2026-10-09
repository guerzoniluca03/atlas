import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

const queries: Record<string, string> = {
  Conflict: '("armed conflict" OR "military clashes" OR "airstrike")',
  Energy: '("oil pipeline" OR "LNG terminal" OR "energy infrastructure")',
  Sanctions: '("economic sanctions" OR "sanctions designation" OR "export controls")',
  Maritime: '("maritime security" OR "shipping disruption" OR "Red Sea shipping")',
};

const countryNames = ['Ukraine', 'Russia', 'Iran', 'China', 'Yemen', 'Algeria', 'Qatar', 'Egypt'] as const;
const CACHE_MS = 15 * 60 * 1000;
const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000;
const FAILURE_COOLDOWN_MS = 60 * 1000;

type Article = {
  title: string;
  url: string;
  domain: string;
  seenDate: string;
  language: string;
  sourceCountry: string;
};
type RawArticle = {
  title?: string;
  url?: string;
  domain?: string;
  seendate?: string;
  language?: string;
  sourcecountry?: string;
};
type Entry = { articles: Article[]; fetchedAt: string; expiresAt: number };

// Shared in this Next.js server process. Restarting the server clears the cache.
const cache = new Map<string, Entry>();
const pending = new Map<string, Promise<Entry>>();
let providerCooldownUntil = 0;

function payload(category: string, entry: Entry, stale: boolean, warning?: string) {
  return {
    category,
    articles: entry.articles,
    fetchedAt: entry.fetchedAt,
    provider: 'GDELT DOC 2.0',
    stale,
    ...(warning ? { warning } : {}),
  };
}

async function retrieve(category: string, country: string, key: string): Promise<Entry> {
  const url = new URL('https://api.gdeltproject.org/api/v2/doc/doc');
  const countryTerm = country ? `\"${country}\"` : '';
  const query = country ? `${countryTerm} AND ${queries[category]}` : queries[category];
  url.searchParams.set('query', query);
  url.searchParams.set('mode', 'artlist');
  url.searchParams.set('format', 'json');
  url.searchParams.set('timespan', '1week');
  url.searchParams.set('sort', 'datedesc');
  url.searchParams.set('maxrecords', '30');

  const response = await fetch(url.toString(), {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : 0;
      providerCooldownUntil = Date.now() + Math.max(RATE_LIMIT_COOLDOWN_MS, Math.min(seconds * 1000, 60 * 60 * 1000));
    } else {
      providerCooldownUntil = Math.max(providerCooldownUntil, Date.now() + FAILURE_COOLDOWN_MS);
    }
    throw new Error(`News provider returned HTTP ${response.status}`);
  }

  const raw = (await response.json()) as { articles?: RawArticle[] };
  if (!Array.isArray(raw.articles)) throw new Error('News provider returned an unexpected response');
  const articles: Article[] = raw.articles
    .filter((a): a is RawArticle & { title: string; url: string } =>
      typeof a.title === 'string' && typeof a.url === 'string' && /^https?:\/\//i.test(a.url))
    .map(a => ({
      title: a.title,
      url: a.url,
      domain: a.domain || 'Unknown publisher',
      seenDate: a.seendate || '',
      language: a.language || '',
      sourceCountry: a.sourcecountry || '',
    }));
  const now = Date.now();
  const entry = { articles, fetchedAt: new Date(now).toISOString(), expiresAt: now + CACHE_MS };
  cache.set(key, entry);
  return entry;
}

export async function GET(req: NextRequest) {
  const requested = req.nextUrl.searchParams.get('category') || 'Conflict';
  const category = Object.keys(queries).find(k => k.toLowerCase() === requested.toLowerCase());
  if (!category) return NextResponse.json({ error: 'Invalid category' }, { status: 400 });

  const requestedCountry = req.nextUrl.searchParams.get('country')?.trim() || '';
  const country = requestedCountry ? countryNames.find(c => c.toLowerCase() === requestedCountry.toLowerCase()) : '';
  if (requestedCountry && !country) return NextResponse.json({ error: 'Unsupported country' }, { status: 400 });
  const key = `${country || 'Global'}:${category}`;
  const now = Date.now();
  const saved = cache.get(key);
  if (saved && saved.expiresAt > now) return NextResponse.json(payload(category, saved, false));

  if (now < providerCooldownUntil) {
    const retryAfterSeconds = Math.ceil((providerCooldownUntil - now) / 1000);
    if (saved) return NextResponse.json({ ...payload(category, saved, true, 'Showing older headlines while the provider is unavailable.'), retryAfterSeconds });
    return NextResponse.json({ error: 'News provider is temporarily limiting requests.', retryAfterSeconds }, { status: 503, headers: { 'Retry-After': String(retryAfterSeconds) } });
  }

  try {
    let task = pending.get(key);
    if (!task) {
      task = retrieve(category, country ?? '', key);
      pending.set(key, task);
      void task.finally(() => { if (pending.get(key) === task) pending.delete(key); }).catch(() => {});
    }
    const fresh = await task;
    return NextResponse.json(payload(category, fresh, false));
  } catch (error) {
    if (saved) return NextResponse.json(payload(category, saved, true, 'Showing older headlines because the news provider is temporarily unavailable.'));
    return NextResponse.json({ error: 'Live news temporarily unavailable. Try again later.', detail: error instanceof Error ? error.message : 'Unknown error' }, { status: 503 });
  }
}
