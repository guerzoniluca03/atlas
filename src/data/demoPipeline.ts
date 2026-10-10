import { mapGeoJson } from './mapGeoJson';
import { importInfrastructure } from './importInfrastructure';
import type { InfrastructureAsset } from './infrastructure';

/** Synthetic geometry exclusively for testing the route renderer; never represent as a real pipeline. */
const demo = mapGeoJson({
  type:'FeatureCollection',
  features:[{
    type:'Feature',
    properties:{id:'route-test',name:'DEMO — Synthetic pipeline route',kind:'Gas pipeline',country:'Synthetic demonstration'},
    geometry:{type:'LineString',coordinates:[[9,35],[10,36],[11,36.5],[12,37]]}
  }]
},{id:'id',name:'name',kind:'kind',country:'country'},{
  provider:'Atlas synthetic test',
  datasetUrl:'https://example.org/atlas-synthetic-test.geojson',
  retrievedAt:'2026-10-09',
  license:'Synthetic test fixture, not a real-world infrastructure dataset'
});
export const demoPipelineAssets: InfrastructureAsset[] = importInfrastructure(demo.batch).accepted;
