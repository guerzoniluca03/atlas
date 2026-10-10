'use client';
import { useEffect, useRef, useState } from 'react';
import type { Incident } from '@/data/events';
import type { InfrastructureAsset } from '@/data/infrastructure';
import {countries, type CountryProfile} from '@/data/countries';

type MapPoint = Incident | (InfrastructureAsset & { lat: number; lng: number; infrastructureMarker: true });
const assetColors: Record<InfrastructureAsset['kind'], string> = { 'Refinery':'#fb923c', 'Teapot refinery':'#f97316', 'LNG terminal':'#2dd4bf', 'LNG import terminal':'#14b8a6', 'Oil pipeline':'#eab308', 'Gas pipeline':'#818cf8', 'Oil port':'#38bdf8', 'Oil export terminal':'#0284c7', 'Oil storage':'#facc15', 'Gas storage':'#a78bfa', 'Petrochemical complex':'#f472b6', 'Gas processing plant':'#c084fc', 'Oil field':'#d97706', 'Gas field':'#6366f1' };
const isAsset = (point: MapPoint): point is Extract<MapPoint,{infrastructureMarker:true}> => 'infrastructureMarker' in point;
const colors = { Conflict: '#f87171', Energy: '#fbbf24', Sanctions: '#a78bfa', Maritime: '#38bdf8' };

type PipelineArc = { asset: InfrastructureAsset; startLat: number; startLng: number; endLat: number; endLng: number };
const pipelineArcs = (assets: InfrastructureAsset[]): PipelineArc[] => assets.flatMap(asset => (asset.kind === 'Oil pipeline' || asset.kind === 'Gas pipeline') && asset.route && asset.route.length > 1 ? asset.route.slice(1).map((end, index) => ({asset, startLat:asset.route![index].lat,startLng:asset.route![index].lng,endLat:end.lat,endLng:end.lng})) : []);
type GlobeApi = {
  globeImageUrl: (url: string) => GlobeApi;
  bumpImageUrl: (url: string) => GlobeApi;
  backgroundColor: (color: string) => GlobeApi;
  pointsData: (items: MapPoint[]) => GlobeApi;
  arcsData: (items: PipelineArc[]) => GlobeApi;
  arcStartLat: (key: string) => GlobeApi;
  arcStartLng: (key: string) => GlobeApi;
  arcEndLat: (key: string) => GlobeApi;
  arcEndLng: (key: string) => GlobeApi;
  arcColor: (fn: (arc: PipelineArc) => string) => GlobeApi;
  arcAltitude: (altitude: number) => GlobeApi;
  arcStroke: (stroke: number) => GlobeApi;
  arcLabel: (fn: (arc: PipelineArc) => string) => GlobeApi;
  onArcClick: (fn: (arc: PipelineArc) => void) => GlobeApi;
  polygonsData: (items: CountryFeature[]) => GlobeApi;
  polygonCapColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonSideColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonStrokeColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonAltitude: (n: number) => GlobeApi;
  polygonLabel: (fn: (item: CountryFeature) => string) => GlobeApi;
  onPolygonClick: (fn: (item: CountryFeature) => void) => GlobeApi;
  pointLat: (key: string) => GlobeApi;
  pointLng: (key: string) => GlobeApi;
  pointColor: (fn: (item: MapPoint) => string) => GlobeApi;
  pointAltitude: (n: number) => GlobeApi;
  pointRadius: (n: number | ((point: MapPoint) => number)) => GlobeApi;
  onPointClick: (fn: (item: MapPoint) => void) => GlobeApi;
  pointLabel: (fn: (item: MapPoint) => string) => GlobeApi;
  width: (n: number) => GlobeApi;
  height: (n: number) => GlobeApi;
  controls: () => { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean };
  pointOfView: (coords: { lat: number; lng: number; altitude: number }, duration?: number) => void;
  _destructor?: () => void;
};

type CountryFeature = {type:'Feature';properties:Record<string,unknown>;geometry:unknown};
const getCountryName = (f:CountryFeature) => String(f.properties.ADMIN ?? f.properties.NAME ?? f.properties.name ?? '');
export default function AtlasMap({ items, selected, onSelect, country, onCountrySelect, assets = [], onAssetSelect }: { items: Incident[]; selected: Incident | null; onSelect: (event: Incident) => void; country: CountryProfile | null; onCountrySelect:(country:CountryProfile)=>void; assets?: InfrastructureAsset[]; onAssetSelect?: (asset:InfrastructureAsset)=>void }) {
  const container = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeApi | null>(null);
  const selectRef = useRef(onSelect);
  const assetSelectRef = useRef(onAssetSelect);
  useEffect(()=>{assetSelectRef.current=onAssetSelect},[onAssetSelect]);
  const points:MapPoint[] = [...items, ...assets.filter(a=>a.coordinates!==null).map(a=>({...a,lat:a.coordinates!.lat,lng:a.coordinates!.lng,infrastructureMarker:true as const}))];
  const selectedRef = useRef(selected);
  const countrySelectRef=useRef(onCountrySelect);
  useEffect(()=>{countrySelectRef.current=onCountrySelect},[onCountrySelect]);
  useEffect(() => { selectedRef.current = selected; }, [selected]);
  const [error, setError] = useState(false);
  useEffect(() => { selectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let disposed = false;
    let resize: ResizeObserver | undefined;
    async function initialize() {
      try {
        const { default: Globe } = await import('globe.gl');
        if (disposed || !container.current) return;
        const instance = new Globe(container.current) as GlobeApi;
        globe.current = instance;
        instance
          .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
          .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
          .backgroundColor('#0b1727')
          .arcStartLat('startLat').arcStartLng('startLng')
          .arcEndLat('endLat').arcEndLng('endLng')
          .arcColor((arc: PipelineArc) => assetColors[arc.asset.kind])
          .arcAltitude(0.004).arcStroke(0.6)
          .arcLabel((arc: PipelineArc) => `${arc.asset.name} · ${arc.asset.kind} · Sourced route geometry`)
          .onArcClick((arc: PipelineArc) => {
            instance.controls().autoRotate = false;
            instance.pointOfView({lat:(arc.startLat+arc.endLat)/2,lng:(arc.startLng+arc.endLng)/2,altitude:1.8},1100);
            assetSelectRef.current?.(arc.asset);
          })
          .pointLat('lat').pointLng('lng')
          .pointColor((e: MapPoint) => isAsset(e) ? assetColors[e.kind] : colors[e.category])
          .pointAltitude(0.022).pointRadius((point: MapPoint) => isAsset(point) ? 0.85 : 0.32)
          .pointLabel((e: MapPoint) => isAsset(e) ? `${e.name} · ${e.kind} · ${e.country} (${e.coordinatePrecision} location)` : `${e.country} · ${e.category}: ${e.title} (${'evidence' in e ? 'UNVERIFIED REPORT / APPROXIMATE COUNTRY LOCATION' : 'DEMO'})`)
          .onPointClick((e: MapPoint) => {
            instance.controls().autoRotate = false;
            instance.pointOfView({ lat: e.lat, lng: e.lng, altitude: 1.8 }, 1100);
            if(isAsset(e)) assetSelectRef.current?.(e);
            else selectRef.current(e);
          });
        // Country polygons are optional: the country selector works even if this request fails.
        fetch('https://raw.githubusercontent.com/holtzy/D3-graph-gallery/master/DATA/world.geojson')
          .then(r=>{if(!r.ok)throw new Error('Country boundaries unavailable');return r.json()})
          .then((geo:{features:CountryFeature[]})=>{
            if(disposed)return;
            const available=geo.features.filter(f=>countries.some(c=>c.name===getCountryName(f)));
            instance.polygonsData(available)
              .polygonCapColor(()=> 'rgba(56,189,248,0.045)')
              .polygonSideColor(()=> 'rgba(56,189,248,0.02)')
              .polygonStrokeColor(()=> 'rgba(56,189,248,0.5)')
              .polygonAltitude(0.003)
              .polygonLabel(f=>`${getCountryName(f)} · Open country dossier`)
              .onPolygonClick(f=>{
                const match=countries.find(c=>c.name===getCountryName(f));
                if(match){instance.controls().autoRotate=false;countrySelectRef.current(match)}
              });
          }).catch(err=>console.warn('Atlas country outlines unavailable; use country selector.',err));
        instance.pointOfView({ lat: 28, lng: 25, altitude: 3.4 });
        const controls = instance.controls();
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.35;
        controls.enableZoom = true;
        resize = new ResizeObserver(() => {
          if (!container.current) return;
          instance.width(container.current.clientWidth).height(container.current.clientHeight);
        });
        resize.observe(container.current);
        instance.width(container.current.clientWidth).height(container.current.clientHeight);
        instance.pointsData(points);
        instance.arcsData(pipelineArcs(assets));
      } catch (err) {
        console.error('Atlas globe initialization failed:', err);
        if (!disposed) setError(true);
      }
    }
    initialize();
    return () => {
      disposed = true;
      resize?.disconnect();
      globe.current?._destructor?.();
      globe.current = null;
    };
  // Mount globe once; update data separately below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { globe.current?.pointsData(points); }, [items, assets]);
  useEffect(() => { globe.current?.arcsData(pipelineArcs(assets)); }, [assets]);

  useEffect(() => {
    if (selected && globe.current) {
      globe.current.controls().autoRotate = false;
      globe.current.pointOfView({ lat: selected.lat, lng: selected.lng, altitude: 1.8 }, 1100);
    }
  }, [selected]);

  useEffect(()=>{
    if(country&&globe.current){globe.current.controls().autoRotate=false;globe.current.pointOfView({lat:country.lat,lng:country.lng,altitude:2.1},1000)}
  },[country]);

  return <div className="relative h-[340px] md:h-[490px] overflow-hidden rounded-xl bg-[#0b1727]">
    <div ref={container} className="h-full w-full" aria-label="Interactive rotating 3D globe showing demo scenarios or geographically associated unverified news reports" />
    {error && <p className="absolute inset-0 grid place-items-center text-sm text-amber-300">Could not load 3D globe. Check your internet connection and WebGL support.</p>}
    <span className="pointer-events-none absolute bottom-3 left-3 rounded bg-[#0b1727]/80 px-2 py-1 text-xs text-slate-300">Drag to rotate · Scroll to zoom · Click an incident, facility, pipeline route, or outlined country</span>
  </div>;
}


