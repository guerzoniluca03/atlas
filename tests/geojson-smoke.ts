import { mapGeoJson } from '../src/data/mapGeoJson';
import { importInfrastructure } from '../src/data/importInfrastructure';
import { infrastructureAssets } from '../src/data/infrastructure';

const metadata = {provider:'Fixture',datasetUrl:'https://example.org/data.geojson',retrievedAt:'2026-10-09',license:'test-only'};
const mapping = {id:'id',name:'name',kind:'kind',country:'country'};
const collection = {type:'FeatureCollection' as const,features:[
  {type:'Feature' as const,properties:{id:'pipeline-1',name:'Test gas route',kind:'Gas pipeline',country:'Example'},geometry:{type:'LineString',coordinates:[[10,20],[11,21],[12,22]]}},
  {type:'Feature' as const,properties:{id:'refinery-1',name:'Test refinery',kind:'Refinery',country:'Example'},geometry:{type:'Point',coordinates:[30,40]}},
  {type:'Feature' as const,properties:{id:'bad',name:'Invalid route',kind:'Oil pipeline',country:'Example'},geometry:{type:'LineString',coordinates:[[200,95],[10,20]]}}
]};
const mapped = mapGeoJson(collection,mapping,metadata);
const imported = importInfrastructure(mapped.batch,infrastructureAssets);
if (mapped.skipped.length !== 1) throw new Error('Invalid geometry was not rejected');
if (imported.accepted.length !== 2 || imported.rejected.length !== 0) throw new Error('Valid point/route not accepted');
const route = imported.accepted.find(a=>a.kind==='Gas pipeline');
if (!route?.route || route.route.length!==3 || route.route[0].lat!==20 || route.route[0].lng!==10) throw new Error('GeoJSON lon/lat order or route geometry incorrect');
const repeat = importInfrastructure(mapped.batch,imported.accepted);
if (repeat.duplicates.length !== 2) throw new Error('Duplicate detection failed');
console.log('PASS: GeoJSON point, pipeline route, invalid geometry and deduplication');
