'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

type Category = 'Conflict' | 'Energy' | 'Sanctions' | 'Maritime';
type Article = { title: string; url: string; domain: string; seenDate: string; language: string; sourceCountry: string };
type Payload = { articles?: Article[]; fetchedAt?: string; stale?: boolean; warning?: string; error?: string; retryAfterSeconds?: number };
type Snapshot = { articles: Article[]; fetchedAt: string; stale: boolean; warning: string };
const categories: Category[] = ['Conflict', 'Energy', 'Sanctions', 'Maritime'];

export default function LiveNews() {
  const [category, setCategory] = useState<Category>('Conflict');
  const [snapshots, setSnapshots] = useState<Partial<Record<Category, Snapshot>>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const sequence = useRef(0);
  const retryAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const active = snapshots[category];

  const load = useCallback(async (signal?: AbortSignal) => {
    if (signal?.aborted || Date.now() < retryAtRef.current || inFlightRef.current) return;
    inFlightRef.current = true;
    const id = ++sequence.current;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/news?category=${encodeURIComponent(category)}`, { cache: 'no-store', signal });
      const data = (await res.json()) as Payload;
      if (signal?.aborted || id !== sequence.current) return;
      if (!res.ok) {
        const until = Date.now() + Math.max(data.retryAfterSeconds || 900, 60) * 1000;
        retryAtRef.current = until;
        setRetryAt(until);
        throw new Error(data.error || `News request failed (${res.status})`);
      }
      retryAtRef.current = 0;
      setRetryAt(0);
      setSnapshots(prev => ({ ...prev, [category]: {
        articles: data.articles || [],
        fetchedAt: data.fetchedAt || '',
        stale: !!data.stale,
        warning: data.warning || '',
      } }));
    } catch (e) {
      if (signal?.aborted || id !== sequence.current) return;
      setError(e instanceof Error ? e.message : 'Unable to retrieve news');
    } finally {
      inFlightRef.current = false;
      if (id === sequence.current) setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const timer = setInterval(() => { if (Date.now() >= retryAtRef.current) void load(controller.signal); }, 15 * 60 * 1000);
    return () => { controller.abort(); clearInterval(timer); sequence.current += 1; inFlightRef.current = false; };
  }, [load]);

  return <section className="panel p-4 md:p-5 space-y-4" aria-label="Live news monitoring">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <div><h3 className="font-semibold text-lg">Live News Monitor</h3><p className="muted text-xs">GDELT-indexed reporting · Headlines are not verified incidents</p></div>
      <button onClick={() => void load()} disabled={loading || Date.now() < retryAt} className="border border-cyan-600 rounded-lg px-3 py-2 text-sm text-cyan-300 disabled:opacity-50">{loading ? 'Loading…' : 'Refresh news'}</button>
    </div>
    <div className="flex flex-wrap gap-2">{categories.map(c => <button key={c} onClick={() => setCategory(c)} className={`rounded-full border px-3 py-1.5 text-xs ${category === c ? 'border-cyan-400 text-cyan-300 bg-cyan-950/40' : 'border-[#2b3b50] muted'}`}>{c}</button>)}</div>
    {active?.fetchedAt && <p className="muted text-xs">Last retrieved: {new Date(active.fetchedAt).toLocaleString()} · Checks approximately every 15 minutes</p>}
    {active?.stale && <p className="text-amber-300 text-sm">Cached headlines (may be outdated). {active.warning}</p>}
    {error && <p role="alert" className="text-amber-300 text-sm">{error}{active ? ' — Showing previously retrieved headlines.' : ' — Your synthetic map remains available.'}</p>}
    {!loading && !error && active && active.articles.length === 0 && <p className="muted text-sm">No articles returned for this category.</p>}
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{(active?.articles || []).map((a, i) => <a key={`${a.url}-${i}`} href={a.url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#2b3b50] bg-[#0b1727] p-4 hover:border-cyan-600 transition"><p className="text-sm font-medium">{a.title}</p><p className="muted text-xs mt-3">{a.domain}{a.seenDate ? ` · Indexed ${a.seenDate}` : ''}</p><p className="text-cyan-300 text-xs mt-2">Read original article ↗</p></a>)}</div>
    <p className="text-xs text-amber-300">News coverage is automatically indexed by GDELT and may contain errors, duplication, or misleading claims. Publication and indexing times can differ. These articles do not populate the globe or establish event severity.</p>
  </section>;
}
