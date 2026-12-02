'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { classify, type FeedItem, type Topic } from '@/lib/intelligence';

type IndexedArticle = { title: string; url: string; domain: string; seenDate: string };
type IndexedFeed = { articles?: IndexedArticle[]; fetchedAt?: string; stale?: boolean; retryAfterSeconds?: number };
type PublisherFeed = { items?: FeedItem[]; fetchedAt?: string; stale?: boolean };
type Article = { title: string; url: string; publisher: string; date: string; dateKind: 'Published' | 'Indexed' };
type Snapshot = { articles: Article[]; fetchedAt: string; stale: boolean; providers: string[] };
const categories: Topic[] = ['Conflict', 'Energy', 'Sanctions', 'Maritime'];
const fiveMinutes = 5 * 60 * 1000;
const week = 7 * 24 * 60 * 60 * 1000;

function indexedDate(value: string) {
  return value.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z');
}

function cleanArticles(items: Article[]) {
  const cutoff = Date.now() - week;
  const articles = new Map<string, Article>();
  for (const item of items) {
    if (!item.title || (item.date && !(Date.parse(item.date) >= cutoff))) continue;
    try {
      const url = new URL(item.url);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
      url.hash = '';
      for (const key of [...url.searchParams.keys()]) if (key.startsWith('utm_')) url.searchParams.delete(key);
      const key = url.toString();
      if (!articles.has(key)) articles.set(key, { ...item, url: key });
    } catch {
      // Ignore invalid links from providers.
    }
  }
  return [...articles.values()]
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
    .slice(0, 30);
}

function displayDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function LiveNews() {
  const [category, setCategory] = useState<Topic>('Conflict');
  const [snapshots, setSnapshots] = useState<Partial<Record<Topic, Snapshot>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  const indexedRetryAt = useRef(0);
  const active = snapshots[category];

  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
    setLoading(true);
    setError(false);

    const publisher = fetch('/api/sources', { cache: 'no-store', signal }).then(async response => {
      if (!response.ok) return null;
      const feed = await response.json() as PublisherFeed;
      return feed.fetchedAt && Array.isArray(feed.items) ? feed : null;
    }).catch(() => null);

    const index = Date.now() < indexedRetryAt.current ? Promise.resolve(null) :
      fetch('/api/news?category=' + encodeURIComponent(category), { cache: 'no-store', signal }).then(async response => {
        const feed = await response.json() as IndexedFeed;
        if (!response.ok) {
          if (!controller.signal.aborted) {
            indexedRetryAt.current = Date.now() + (feed.retryAfterSeconds || 60) * 1000;
          }
          return null;
        }
        return feed.fetchedAt && Array.isArray(feed.articles) ? feed : null;
      }).catch(() => null);

    const [rss, gdelt] = await Promise.all([publisher, index]);
    if (controller.signal.aborted) return;
    setLoading(false);
    if (!rss && !gdelt) {
      setError(true);
      return;
    }

    const articles = cleanArticles([
      ...(rss?.items || []).filter(item => classify(item).topics.includes(category)).map(item => ({
        title: item.title, url: item.url, publisher: item.source, date: item.publishedAt, dateKind: 'Published' as const,
      })),
      ...(gdelt?.articles || []).map(item => ({
        title: item.title, url: item.url, publisher: item.domain, date: indexedDate(item.seenDate), dateKind: 'Indexed' as const,
      })),
    ]);
    const fetchedAt = [rss?.fetchedAt || '', gdelt?.fetchedAt || ''].sort().at(-1) || '';
    setSnapshots(current => ({ ...current, [category]: {
      articles,
      fetchedAt,
      stale: (!rss || !!rss.stale) && (!gdelt || !!gdelt.stale),
      providers: [...(rss ? ['Publisher feeds'] : []), ...(gdelt ? ['GDELT'] : [])],
    } }));
  }, [category]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, fiveMinutes);
    return () => { request.current?.abort(); clearInterval(timer); };
  }, [load]);

  return (
    <section className="panel p-4 md:p-5 space-y-4" aria-label="Live news monitoring">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="font-semibold text-lg">Live News Monitor</h3>
          <p className="muted text-xs">Publisher headlines and indexed reporting</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading}
          className="border border-cyan-600 rounded-lg px-3 py-2 text-sm text-cyan-300 disabled:opacity-50">
          {loading ? 'Loading…' : 'Refresh news'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">{categories.map(topic => (
        <button key={topic} type="button" aria-pressed={category === topic} onClick={() => setCategory(topic)}
          className={`rounded-full border px-3 py-1.5 text-xs ${category === topic ? 'border-cyan-400 text-cyan-300 bg-cyan-950/40' : 'border-[#2b3b50] muted'}`}>
          {topic}
        </button>
      ))}</div>
      {active?.fetchedAt && <p className="muted text-xs" role="status">
        {active.providers.join(' · ')} · Last retrieved {displayDate(active.fetchedAt)}
        {active.stale ? ' · Cached headlines' : ''}
      </p>}
      {error && <p role="alert" className="text-amber-300 text-sm">
        {active ? 'Feeds are temporarily unavailable. Showing the last retrieved headlines.' : 'News feeds are temporarily unavailable.'}
      </p>}
      {!loading && !error && active?.articles.length === 0 && <p className="muted text-sm">No recent headlines match this category.</p>}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{active?.articles.map(article => (
        <a key={article.url} href={article.url} target="_blank" rel="noopener noreferrer"
          className="rounded-lg border border-[#2b3b50] bg-[#0b1727] p-4 hover:border-cyan-600 transition">
          <p className="text-sm font-medium">{article.title}</p>
          <p className="muted text-xs mt-3">
            {article.publisher}{article.date ? <> · {article.dateKind} <time dateTime={article.date}>{displayDate(article.date)}</time></> : null}
          </p>
          <p className="text-cyan-300 text-xs mt-2">Read original article ↗</p>
        </a>
      ))}</div>
      <p className="text-xs muted">Headlines are grouped by topic. Publication and indexing times can differ. Atlas displays these as source reports.</p>
    </section>
  );
}
