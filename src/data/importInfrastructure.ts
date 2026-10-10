import { InfrastructureAsset, validateAsset } from './infrastructure';

/** A source-neutral import boundary. Callers must map and license-check upstream data. */
export type ImportBatch = {
  provider: string;
  datasetUrl: string;
  retrievedAt: string;
  license: string;
  assets: InfrastructureAsset[];
};
export type ImportResult = {
  accepted: InfrastructureAsset[];
  rejected: { index: number; id: string; reason: string }[];
  duplicates: { index: number; id: string; existingId: string }[];
};
const norm = (s: string) => s.normalize('NFKC').trim().toLocaleLowerCase('en').replace(/\s+/g, ' ');
const keyFor = (a: InfrastructureAsset) => [norm(a.kind), norm(a.country), norm(a.name)].join('|');

/** Conservative matching: never merge on proximity alone or conflate similarly named sites. */
export function importInfrastructure(batch: ImportBatch, existing: InfrastructureAsset[] = []): ImportResult {
  if (!batch.provider.trim() || !batch.datasetUrl.startsWith('https://') ||
      !batch.license.trim() || !Number.isFinite(Date.parse(batch.retrievedAt))) {
    throw new Error('Import requires provider, HTTPS dataset URL, retrieval date and license.');
  }
  const accepted: InfrastructureAsset[] = [];
  const rejected: ImportResult['rejected'] = [];
  const duplicates: ImportResult['duplicates'] = [];
  const ids = new Map<string, string>();
  const names = new Map<string, string>();
  for (const asset of existing) {
    ids.set(norm(asset.id), asset.id);
    names.set(keyFor(asset), asset.id);
  }
  batch.assets.forEach((asset, index) => {
    if (!validateAsset(asset)) {
      rejected.push({ index, id: asset.id, reason: 'Invalid asset or missing source provenance' });
      return;
    }
    const id = norm(asset.id);
    const key = keyFor(asset);
    const match = ids.get(id) ?? names.get(key);
    if (match) {
      duplicates.push({ index, id: asset.id, existingId: match });
      return;
    }
    ids.set(id, asset.id);
    names.set(key, asset.id);
    accepted.push(asset);
  });
  return { accepted, rejected, duplicates };
}
