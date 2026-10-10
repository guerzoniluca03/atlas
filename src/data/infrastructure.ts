export type InfrastructureKind = 'Refinery' | 'Teapot refinery' | 'LNG terminal' | 'Oil pipeline' | 'Gas pipeline' | 'Oil port' | 'LNG import terminal' | 'Oil export terminal' | 'Oil storage' | 'Gas storage' | 'Petrochemical complex' | 'Gas processing plant' | 'Oil field' | 'Gas field';
export type CoordinatePrecision = 'site' | 'approximate' | 'route-unknown';
export type InfrastructureAsset = {
  id: string;
  name: string;
  kind: InfrastructureKind;
  country: string;
  operator: string | null;
  owner?: string | null;
  capacity?: { value: number; unit: 'bpd' | 'mtpa' | 'bcm/year' | 'm3' | 'barrels'; asOf?: string };
  route?: { lat: number; lng: number }[];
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
  if (asset.capacity && (!Number.isFinite(asset.capacity.value) || asset.capacity.value < 0 || (asset.capacity.asOf && !Number.isFinite(Date.parse(asset.capacity.asOf))))) return false;
  if (asset.route && (asset.route.length < 2 || !asset.route.every(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180))) return false;
  if (asset.route && asset.kind !== 'Oil pipeline' && asset.kind !== 'Gas pipeline') return false;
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
,
  { id: 'eacop', name: 'East African Crude Oil Pipeline (EACOP)', kind: 'Oil pipeline', country: 'Uganda / Tanzania', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Project reference — precise route, operator and current status require verification', url: 'https://www.eacop.com/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'transmed', name: 'Trans-Mediterranean Gas Pipeline (TransMed)', kind: 'Gas pipeline', country: 'Algeria / Tunisia / Italy', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Project reference — precise route, operator and current status require verification', url: 'https://www.eni.com/en-IT/operations/natural-gas.html', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'druzhba', name: 'Druzhba Oil Pipeline', kind: 'Oil pipeline', country: 'Russia / Central Europe', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Project reference — precise route, operator and current status require verification', url: 'https://www.iea.org/reports/oil-market-report', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'nigeria-morocco', name: 'Nigeria–Morocco Gas Pipeline (proposed)', kind: 'Gas pipeline', country: 'Nigeria / Morocco', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Project reference — precise route, operator and current status require verification', url: 'https://globalenergymonitor.org/projects/global-gas-infrastructure-tracker/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'jamnagar', name: 'Jamnagar Refining Complex', kind: 'Refinery', country: 'India', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.ril.com/OurBusinesses/PetroleumRefining.aspx', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'dangote', name: 'Dangote Petroleum Refinery', kind: 'Refinery', country: 'Nigeria', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.dangote.com/our-businesses/refinery/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'ruwais', name: 'Ruwais Refinery', kind: 'Refinery', country: 'United Arab Emirates', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.adnoc.ae/en/our-businesses/downstream', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'qingdao', name: 'Qingdao independent refinery cluster', kind: 'Teapot refinery', country: 'China', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://globalenergymonitor.org/projects/global-oil-infrastructure-tracker/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'rotterdam-port', name: 'Port of Rotterdam energy terminals', kind: 'Oil port', country: 'Netherlands', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.portofrotterdam.com/en', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'fujairah', name: 'Port of Fujairah oil hub', kind: 'Oil port', country: 'United Arab Emirates', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://fujairahport.ae/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'ras-tanura', name: 'Ras Tanura oil export terminal', kind: 'Oil export terminal', country: 'Saudi Arabia', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.aramco.com/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'cushing', name: 'Cushing crude oil storage hub', kind: 'Oil storage', country: 'United States', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.eia.gov/', accessedAt: '2026-10-09' }], lastReviewedAt: null },
  { id: 'sabine-petrochem', name: 'Sabine River petrochemical corridor', kind: 'Petrochemical complex', country: 'United States', operator: null, coordinates: null, coordinatePrecision: 'route-unknown', status: 'unknown', source: [{ label: 'Sector or operator reference; asset-specific coordinates and details pending review', url: 'https://www.eia.gov/', accessedAt: '2026-10-09' }], lastReviewedAt: null }
];