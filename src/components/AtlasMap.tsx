'use client';
import { useEffect, useRef, useState } from 'react';
import type { Incident } from '@/data/events';
import {countries, type CountryProfile} from '@/data/countries';

const colors = { Conflict: '#f87171', Energy: '#fbbf24', Sanctions: '#a78bfa', Maritime: '#38bdf8' };

type GlobeApi = {
  globeImageUrl: (url: string) => GlobeApi;
  bumpImageUrl: (url: string) => GlobeApi;
  backgroundColor: (color: string) => GlobeApi;
  pointsData: (items: Incident[]) => GlobeApi;
  polygonsData: (items: CountryFeature[]) => GlobeApi;
  polygonCapColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonSideColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonStrokeColor: (fn: (item: CountryFeature) => string) => GlobeApi;
  polygonAltitude: (n: number) => GlobeApi;
  polygonLabel: (fn: (item: CountryFeature) => string) => GlobeApi;
  onPolygonClick: (fn: (item: CountryFeature) => void) => GlobeApi;
  pointLat: (key: string) => GlobeApi;
  pointLng: (key: string) => GlobeApi;
  pointColor: (fn: (item: Incident) => string) => GlobeApi;
  pointAltitude: (n: number) => GlobeApi;
  pointRadius: (n: number) => GlobeApi;
  onPointClick: (fn: (item: Incident) => void) => GlobeApi;
  pointLabel: (fn: (item: Incident) => string) => GlobeApi;
  width: (n: number) => GlobeApi;
  height: (n: number) => GlobeApi;
  controls: () => { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean };
  pointOfView: (coords: { lat: number; lng: number; altitude: number }, duration?: number) => void;
  _destructor?: () => void;
};

type CountryFeature = {type:'Feature';properties:Record<string,unknown>;geometry:unknown};
const getCountryName = (f:CountryFeature) => String(f.properties.ADMIN ?? f.properties.NAME ?? f.properties.name ?? '');
export default function AtlasMap({ items, selected, onSelect, country, onCountrySelect }: { items: Incident[]; selected: Incident | null; onSelect: (event: Incident) => void; country: CountryProfile | null; onCountrySelect:(country:CountryProfile)=>void }) {
  const container = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeApi | null>(null);
  const selectRef = useRef(onSelect);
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
          .pointLat('lat').pointLng('lng')
          .pointColor((e: Incident) => colors[e.category])
          .pointAltitude(0.012).pointRadius(0.25)
          .pointLabel((e: Incident) => `${e.country} · ${e.category}: ${e.title} (${'evidence' in e ? 'UNVERIFIED REPORT / APPROXIMATE COUNTRY LOCATION' : 'DEMO'})`)
          .onPointClick((e: Incident) => {
            instance.controls().autoRotate = false;
            instance.pointOfView({ lat: e.lat, lng: e.lng, altitude: 1.8 }, 1100);
            selectRef.current(e);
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
        instance.pointsData(items);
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

  useEffect(() => { globe.current?.pointsData(items); }, [items]);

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
    <span className="pointer-events-none absolute bottom-3 left-3 rounded bg-[#0b1727]/80 px-2 py-1 text-xs text-slate-300">Drag to rotate · Scroll to zoom · Click an incident marker or outlined country</span>
  </div>;
}


