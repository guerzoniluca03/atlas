import { InfrastructureAsset, InfrastructureKind } from './infrastructure';
import { ImportBatch } from './importInfrastructure';

const kinds: readonly InfrastructureKind[] = ['Refinery','Teapot refinery','LNG terminal','Oil pipeline','Gas pipeline','Oil port','LNG import terminal','Oil export terminal','Oil storage','Gas storage','Petrochemical complex','Gas processing plant','Oil field','Gas field'];
type Row = Record<string, unknown>;
const str = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
};
export type RowMapping = {
  id: string; name: string; kind: string; country: string;
  latitude?: string; longitude?: string; operator?: string;
  owner?: string; status?: string; sourceUrl?: string;
};
export type MappedBatch = { batch: ImportBatch; skipped: { index: number; reason: string }[] };

/** Convert already licensed provider rows; never infer missing locations or ownership. */
export function mapInfrastructureRows(
  rows: Row[], mapping: RowMapping,
  metadata: Omit<ImportBatch, 'assets'>
): MappedBatch {
  const assets: InfrastructureAsset[] = [];
  const skipped: MappedBatch['skipped'] = [];
  rows.forEach((row, index) => {
    const kind = str(row[mapping.kind]);
    const id = str(row[mapping.id]);
    const name = str(row[mapping.name]);
    const country = str(row[mapping.country]);
    if (!id || !name || !country || !kinds.includes(kind as InfrastructureKind)) {
      skipped.push({ index, reason: 'Missing required identifier/name/country or unsupported asset kind' });
      return;
    }
    const lat = mapping.latitude ? num(row[mapping.latitude]) : null;
    const lng = mapping.longitude ? num(row[mapping.longitude]) : null;
    if ((lat === null) !== (lng === null) || (lat !== null && (Math.abs(lat) > 90 || Math.abs(lng!) > 180))) {
      skipped.push({ index, reason: 'Incomplete or out-of-range coordinates' });
      return;
    }
    const url = (mapping.sourceUrl && str(row[mapping.sourceUrl])) || metadata.datasetUrl;
    let validUrl = false;
    try { validUrl = new URL(url).protocol === 'https:'; } catch { /* invalid source */ }
    if (!validUrl) {
      skipped.push({ index, reason: 'Invalid HTTPS source URL' });
      return;
    }
    const status = mapping.status ? str(row[mapping.status]) : '';
    const validStatus = ['operating','under-construction','planned','unknown'].includes(status);
    assets.push({
      id: metadata.provider.toLowerCase().replace(/[^a-z0-9]+/g,'-') + ':' + id,
      name, kind: kind as InfrastructureKind, country,
      operator: mapping.operator ? str(row[mapping.operator]) || null : null,
      owner: mapping.owner ? str(row[mapping.owner]) || null : null,
      coordinates: lat === null ? null : { lat, lng: lng! },
      coordinatePrecision: lat === null ? 'route-unknown' : 'approximate',
      status: validStatus ? status as InfrastructureAsset['status'] : 'unknown',
      source: [{ label: metadata.provider + ' dataset record', url, accessedAt: metadata.retrievedAt }],
      lastReviewedAt: null
    });
  });
  return { batch: { ...metadata, assets }, skipped };
}
