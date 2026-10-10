import type { Category, Incident } from '@/data/events';

/** An attributed report is not automatically a verified geopolitical incident. */
export type EventEvidence = {
  url: string;
  publisher: string;
  publishedAt: string | null;
  retrievedAt: string;
};

export type AttributedIncident = Incident & {
  evidence: EventEvidence[];
  verification: 'reported' | 'corroborated' | 'verified';
  locationPrecision: 'site' | 'city' | 'region' | 'country';
};

/** Validate incoming reports before showing them as map markers. */
export function normalizeReport(input: {
  id: number; title: string; country: string; category: Category;
  lat: number; lng: number; summary: string; sourceUrl: string;
  publisher: string; publishedAt?: string | null; retrievedAt: string;
  locationPrecision: AttributedIncident['locationPrecision'];
}): AttributedIncident | null {
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90 ||
      !Number.isFinite(input.lng) || input.lng < -180 || input.lng > 180 ||
      !input.title.trim() || !input.country.trim() || !input.publisher.trim()) return null;
  let url: URL;
  try { url = new URL(input.sourceUrl); } catch { return null; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!Number.isFinite(Date.parse(input.retrievedAt))) return null;
  if (input.publishedAt && !Number.isFinite(Date.parse(input.publishedAt))) return null;
  return {
    id: input.id, title: input.title, country: input.country,
    category: input.category, lat: input.lat, lng: input.lng,
    date: input.publishedAt ?? input.retrievedAt,
    severity: 'Low', // Not a risk assessment; never infer severity from a headline.
    summary: input.summary, source: input.publisher,
    evidence: [{url: url.toString(), publisher: input.publisher,
      publishedAt: input.publishedAt ?? null, retrievedAt: input.retrievedAt}],
    verification: 'reported', locationPrecision: input.locationPrecision,
  };
}
