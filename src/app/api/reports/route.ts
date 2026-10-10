import { NextRequest, NextResponse } from 'next/server';
import { normalizeReport } from '@/lib/eventAttribution';
import type { Category } from '@/data/events';
import { GET as getNews } from '@/app/api/news/route';

export const runtime = 'nodejs';
const categories: Category[] = ['Conflict', 'Energy', 'Sanctions', 'Maritime'];
// Approximate country centroids. These are NOT event coordinates.
const locations: Record<string, [number, number]> = {
  Ukraine: [49, 32], Russia: [61, 105], Iran: [32, 54],
  China: [35, 103], Yemen: [15.5, 47.5], Algeria: [28, 3],
  Qatar: [25.3, 51.2], Egypt: [27, 30],
};
type NewsArticle = { title: string; url: string; domain: string; seenDate: string };
type NewsPayload = { articles?: NewsArticle[]; fetchedAt?: string; stale?: boolean; error?: string };

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'Conflict';
  if (!categories.includes(category as Category))
    return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
  const country = req.nextUrl.searchParams.get('country') || '';
  if (country && !Object.prototype.hasOwnProperty.call(locations, country))
    return NextResponse.json({ error: 'Unsupported country' }, { status: 400 });

  const endpoint = new URL('/api/news', req.nextUrl.origin);
  endpoint.searchParams.set('category', category);
  if (country) endpoint.searchParams.set('country', country);
  try {
    // Invoke the existing handler directly; avoid an HTTP request back into this server.
    const response = await getNews(new NextRequest(endpoint));
    const payload = (await response.json()) as NewsPayload;
    if (!response.ok) return NextResponse.json({ error: payload.error || 'News unavailable' }, { status: 503 });
    const retrievedAt = payload.fetchedAt || new Date().toISOString();
    const seen = new Set<string>();
    const reports = (payload.articles || []).flatMap((article, index) => {
      // Country must be explicit in the title; otherwise we cannot responsibly place a marker.
      const match = Object.keys(locations).find(name =>
        new RegExp('\\b' + name + '\\b', 'i').test(article.title));
      if (!match || (country && match !== country) || seen.has(article.url)) return [];
      seen.add(article.url);
      const [lat, lng] = locations[match];
      const report = normalizeReport({
        id: index + 10000, title: article.title, country: match,
        category: category as Category, lat, lng,
        summary: 'Geographically associated news report. Event occurrence and precise location are unverified.',
        sourceUrl: article.url, publisher: article.domain || 'Unknown publisher',
        retrievedAt, locationPrecision: 'country',
      });
      return report ? [report] : [];
    });
    return NextResponse.json({
      reports, fetchedAt: retrievedAt, stale: !!payload.stale,
      markerMeaning: 'Approximate country centroid for a news report, not a verified event location',
      warning: 'These are unverified reports; article mentions and country centroids do not establish event occurrence or precise location.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to retrieve attributed reports' }, { status: 503 });
  }
}
