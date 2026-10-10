import type { InfrastructureAsset, InfrastructureKind } from './infrastructure';
import type { ImportBatch } from './importInfrastructure';

type Properties = Record<string, unknown>;
type Geometry = { type: string; coordinates: unknown };
type Feature = { type: 'Feature'; id?: string | number; properties: Properties | null; geometry: Geometry | null };
type FeatureCollection = { type: 'FeatureCollection'; features: Feature[] };
export type GeoJsonMapping = { id: string; name: string; kind: string; country: string; operator?: string; owner?: string; status?: string; sourceUrl?: string };
export type GeoJsonImport = { batch: ImportBatch; skipped: { index: number; reason: string }[] };
const kinds: InfrastructureKind[] = ['Refinery','Teapot refinery','LNG terminal','Oil pipeline','Gas pipeline','Oil port','LNG import terminal','Oil export terminal','Oil storage','Gas storage','Petrochemical complex','Gas processing plant','Oil field','Gas field'];
const string = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const coord = (v: unknown): { lat: number; lng: number } | null => {
  if (!Array.isArray(v) || v.length < 2) return null;
  const [lng, lat] = v;
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};

/** Accept a supplied, licensed GeoJSON FeatureCollection. No network calls or inferred geometries. */
export function mapGeoJson(collection: FeatureCollection, mapping: GeoJsonMapping, metadata: Omit<ImportBatch,'assets'>): GeoJsonImport {
  if (!collection || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) throw new Error('Expected GeoJSON FeatureCollection');
  const assets: InfrastructureAsset[] = [];
  const skipped: GeoJsonImport['skipped'] = [];
  collection.features.forEach((feature, index) => {
    const p = feature?.properties;
    const g = feature?.geometry;
    if (!p || !g || feature.type !== 'Feature') { skipped.push({ index, reason: 'Missing feature properties or geometry' }); return; }
    const kind = string(p[mapping.kind]) as InfrastructureKind;
    const name = string(p[mapping.name]);
    const country = string(p[mapping.country]);
    const id = string(p[mapping.id]) || (feature.id === undefined ? '' : String(feature.id));
    if (!id || !name || !country || !kinds.includes(kind)) { skipped.push({ index, reason: 'Missing identifier/name/country or unsupported category' }); return; }
    const isPipeline = kind === 'Oil pipeline' || kind === 'Gas pipeline';
    let point: {lat:number;lng:number} | null = null;
    let route: {lat:number;lng:number}[] | undefined;
    if (g.type === 'Point' && !isPipeline) {
      point = coord(g.coordinates);
      if (!point) { skipped.push({ index, reason: 'Invalid point coordinates' }); return; }
    } else if (g.type === 'LineString' && isPipeline) {
      if (!Array.isArray(g.coordinates)) { skipped.push({ index, reason: 'Invalid line geometry' }); return; }
      const vertices = g.coordinates.map(coord);
      if (vertices.length < 2 || vertices.some(v => !v)) { skipped.push({ index, reason: 'Invalid route vertices' }); return; }
      route = vertices as {lat:number;lng:number}[];
    } else { skipped.push({ index, reason: 'Unsupported geometry for asset category' }); return; }
    const rawStatus = mapping.status ? string(p[mapping.status]) : '';
    const status = ['operating','under-construction','planned'].includes(rawStatus) ? rawStatus as InfrastructureAsset['status'] : 'unknown';
    const sourceUrl = (mapping.sourceUrl && string(p[mapping.sourceUrl])) || metadata.datasetUrl;
    try { if (new URL(sourceUrl).protocol !== 'https:') throw new Error(); }
    catch { skipped.push({ index, reason: 'Invalid source URL' }); return; }
    assets.push({
      id: metadata.provider.toLowerCase().replace(/[^a-z0-9]+/g,'-') + ':' + id,
      name, kind, country,
      operator: mapping.operator ? string(p[mapping.operator]) || null : null,
      owner: mapping.owner ? string(p[mapping.owner]) || null : null,
      coordinates: point,
      coordinatePrecision: point ? 'approximate' : 'route-unknown',
      ...(route ? {route} : {}),
      status,
      source: [{ label: metadata.provider + ' GeoJSON record', url: sourceUrl, accessedAt: metadata.retrievedAt }],
      lastReviewedAt: null
    });
  });
  return { batch: {...metadata, assets}, skipped };
}
