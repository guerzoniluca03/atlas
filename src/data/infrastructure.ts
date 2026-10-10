export type InfrastructureKind = 'Refinery' | 'LNG terminal' | 'Oil pipeline' | 'Gas pipeline';
export type CoordinatePrecision = 'site' | 'approximate' | 'route-unknown';
export type InfrastructureAsset = {
  id: string;
  name: string;
  kind: InfrastructureKind;
  country: string;
  operator: string | null;
  coordinates: { lat: number; lng: number } | null;
  coordinatePrecision: CoordinatePrecision;
  status: 'operating' | 'under-construction' | 'planned' | 'unknown';
  source: { label: string; url: string; accessedAt: string }[];
  lastReviewedAt: string | null;
};

/** Require provenance and avoid plotting pipelines as fictitious single-point routes. */
export function validateAsset(asset: InfrastructureAsset): boolean {
  if (!asset.id.trim() || !asset.name.trim() || !asset.country.trim()) return false;
  if (!asset.source.length || !asset.source.every(s => {
    try {
      const url = new URL(s.url);
      return (url.protocol === 'https:' || url.protocol === 'http:') &&
        Boolean(s.label.trim()) && Number.isFinite(Date.parse(s.accessedAt));
    } catch { return false; }
  })) return false;
  if (asset.coordinates) {
    if (!Number.isFinite(asset.coordinates.lat) || Math.abs(asset.coordinates.lat) > 90 ||
        !Number.isFinite(asset.coordinates.lng) || Math.abs(asset.coordinates.lng) > 180) return false;
    if (asset.coordinatePrecision === 'route-unknown') return false;
  } else if (asset.coordinatePrecision !== 'route-unknown') return false;
  return true;
}

// Status and coordinate precision are sourced; records are not independently audited.
export const infrastructureAssets: InfrastructureAsset[] = [
  {
    id: 'us-sabine-pass-lng',
    name: 'Sabine Pass LNG Terminal',
    kind: 'LNG terminal',
    country: 'United States',
    operator: 'Cheniere Energy',
    coordinates: { lat: 29.7541, lng: -93.8741 },
    coordinatePrecision: 'site',
    status: 'operating',
    source: [
      { label: 'Global Energy Monitor terminal record (site location and operator)', url: 'https://lngatlas.org/terminal/sabine-pass-lng-terminal-us/', accessedAt: '2026-10-09' },
      { label: 'U.S. International Trade Administration site record', url: 'https://ofis.trade.gov/Site/Details/1070', accessedAt: '2026-10-09' }
    ],
    lastReviewedAt: '2026-10-09'
  },
  {
    id: 'us-port-arthur-lng',
    name: 'Port Arthur LNG Terminal',
    kind: 'LNG terminal',
    country: 'United States',
    operator: 'Sempra Infrastructure',
    coordinates: { lat: 29.8117, lng: -93.9596 },
    coordinatePrecision: 'approximate',
    status: 'under-construction',
    source: [
      { label: 'Sempra Infrastructure project overview (construction status)', url: 'https://semprainfrastructure.com/what-we-do/lng/port-arthur-lng/', accessedAt: '2026-10-09' },
      { label: 'Global Energy Monitor terminal record (approximate coordinates)', url: 'https://www.lngatlas.org/terminal/port-arthur-lng-terminal-us/', accessedAt: '2026-10-09' }
    ],
    lastReviewedAt: '2026-10-09'
  }
];
