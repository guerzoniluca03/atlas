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

// No unverified facilities are shipped as real infrastructure.
// Records are added only after verifying source, status, and location.
export const infrastructureAssets: InfrastructureAsset[] = [];
