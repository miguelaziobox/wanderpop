import {Token} from '@/components/TravelBag';
import explorerIcon from '@/character/explorer.svg?raw';
import {mapDensity,touchDisplay} from './display';
import type {Sport} from '@/components/match';
import {Garage} from '@/components/Garage';
import {PlaceCard} from '@/components/PlaceCard';
import {placeByKey,type Place} from '@/world/Places';
import {Walk} from '@/components/Walk';
import type {FootTour} from '@/world/FootTour';
import {Drive} from '@/components/Drive';
import {Flight} from '@/components/Flight';
import type {BalloonFlight} from '@/world/BalloonFlight';
import type {CarChoice,Driver} from '@/world/Driver';
import {Views,views,type View} from '@/components/Views';
import {BookLogo} from '@/components/BookLogo';
import {MapTools} from '@/components/FullscreenButton';
import {Passport,usePassport} from '@/components/Passport';
import {streetGuide,visitStamp} from '@/components/passportData';
import {Keepsake,postcard} from '@/components/Keepsake';
import {type Surprise} from '@/world/Surprises';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl, { type Map as MapLibreMap, type Marker } from 'maplibre-gl';
import { useShallow } from 'zustand/react/shallow';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  CITY_CATALOG,
  getLocaleStrings,
  resolveRuntimeConfig,
  type SupportedLocale,
} from '@/app/config';
import {
  ChunkIndexSchema,
  CityManifestSchema,
  CityOverridesFileSchema,
  LandmarkManifestSchema,
  WalkGraphSchema,
  type BuildingOverride,
  type LandmarkRecord,
} from '@/schemas/citySchema';
import { addPaperRelief, buildPaperMapStyle, regionalPaperStyle } from '@/geo/mapLayers';
import { CityWorldLayer } from '@/world/CityWorld';
import { HOUSE_REVEAL_ZOOM } from '@/world/ChunkManager';
import { CameraCoordinator } from '@/camera/CameraCoordinator';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import { computeTravelerVisibility } from '@/camera/travelerVisibility';
import { MapControls, JourneyMenu } from '@/components/MapControls';
import { MonumentInfoPanel } from '@/components/MonumentInfoPanel';
import { AboutModal } from '@/components/AboutModal';
import { PerformanceHUD } from '@/debug/PerformanceHUD';

async function fetchJson(url: string, label: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${label} HTTP ${res.status} (${url})`);
  return res.json();
}

function createRegionalTravelerSvg(ariaLabel: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'wp-regional-traveler-marker';
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', ariaLabel);
  el.innerHTML = explorerIcon;
  return el;
}

function createLandmarkMarkerEl(
  lm: LandmarkRecord,
  label: string,
  ariaLabel: string,
  onClick: () => void
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `wp-landmark-pin ${lm.slot === 'hero' ? 'wp-landmark-pin-hero' : ''}`;
  btn.setAttribute('aria-label', ariaLabel);
  btn.dataset.testid = `landmark-marker-${lm.id}`;
  const dot = document.createElement('span');
  dot.className = 'wp-landmark-dot';
  dot.setAttribute('aria-hidden', 'true');
  const pill = document.createElement('span');
  pill.className = 'wp-landmark-pill';
  pill.textContent = label;
  btn.append(dot, pill);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

const Story=React.lazy(()=>import('@/components/Story'));
const AbbeyVisit=React.lazy(()=>import('@/abbey/Visit'));

const abbeyViews=[views[38],views[41]] as const;
function abbeyZoom(view:typeof abbeyViews[number],w:number,h:number){
  if(view===views[38])return view[4]+Math.log2(Math.max(320,Math.min(h,1.65*w))/660);
  return view[4]+Math.log2(Math.max(.32,Math.min(1.25,w/1070,h/640)));
}

export const App: React.FC = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const worldRef = useRef<CityWorldLayer | null>(null);
  const [hints,setHints]=useState(false);
  const hintsRef=useRef(false);
  const passport=useRef<()=>void>(null);
  const book=usePassport(useCallback((i:number)=>worldRef.current?.surprises.stamp(i),[]));
  const guide=useRef<ReturnType<typeof streetGuide>|null>(null);
  const [letter,invite]=useState<'both'|'love'|null>(null);
  const [insideAbbey,setInsideAbbey]=useState(false);
  const [place,selectPlace]=useState<Place>();
  function openPlace(key:string){
    const st=useWanderPopStore.getState();
    st.closeLandmarkPanel();st.pauseWalk('inspect');st.setSelectedBuilding(null);st.setCameraFollowsTraveler(false);
    invite(null);selectPlace(placeByKey(key));setRouteUnavailable(false);
  }
  const [story,showStory]=useState<'love'|'founding'|'local'|null>(null);
  const [muted,mute]=useState(false);
  const reading=useRef(false);
  const follow=useRef(false);
  const [keepsake,setKeepsake]=useState('');
  const clock=useRef(14);
  const [playing,setPlaying]=useState<Surprise>();
  const coordinatorRef = useRef<CameraCoordinator | null>(null);
  const regionalMarkerRef = useRef<Marker | null>(null);
  const syncMarkerRef = useRef<(() => void) | null>(null);
  const landmarkMarkersRef = useRef<
    Map<string, { marker: Marker; locale: SupportedLocale }>
  >(new Map());

  const [clouds,setClouds]=useState(54);
  const [sport,playSport]=useState<Sport>();
  const [choosing,chooseCar]=useState(false);
  const [tour,setTour]=useState<FootTour>();
  const [tourWait,setTourWait]=useState(false);
  const [driving,drive]=useState<Driver>();
  const [flight,setFlight]=useState<BalloonFlight>();
  const [driveWait,waiting]=useState(false);
  const [street,setStreet]=useState(false);
  const overhead=useRef<maplibregl.CameraOptions>({zoom:19,pitch:52});
  const [hour,setHour]=useState(14);
  const [ambient,setAmbient]=useState(true);
  const [closeUp,setCloseUp]=useState(false);
  const [routeUnavailable,setRouteUnavailable]=useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  const {
    cityId,
    setCityId,
    locale,
    setLocale,
    setDebugMode,
    setContinuousBenchmark,
    setReducedMotion,
    webglFailed,
    setWebglFailed,
    journeyState,
    manifest,
    setManifest,
    landmarks,
    setLandmarks,
    visibleLandmarkIds,
    activeLandmarkId,
    closeLandmarkPanel,
    setAboutOpen,
    setSelectedBuilding,
    setOverrides,
    showOsmFootprintsDebug,
    sharedMasksEnabled,
    terrainEnabled,
    continuousBenchmark,
  } = useWanderPopStore(
    useShallow((s) => ({
      cityId: s.cityId,
      setCityId: s.setCityId,
      locale: s.locale,
      setLocale: s.setLocale,
      setDebugMode: s.setDebugMode,
      setContinuousBenchmark: s.setContinuousBenchmark,
      setReducedMotion: s.setReducedMotion,
      webglFailed: s.webglFailed,
      setWebglFailed: s.setWebglFailed,
      journeyState: s.journeyState,
      manifest: s.manifest,
      setManifest: s.setManifest,
      landmarks: s.landmarks,
      setLandmarks: s.setLandmarks,
      visibleLandmarkIds: s.visibleLandmarkIds,
      activeLandmarkId: s.activeLandmarkId,
      closeLandmarkPanel: s.closeLandmarkPanel,
      setAboutOpen: s.setAboutOpen,
      setSelectedBuilding: s.setSelectedBuilding,
      setOverrides: s.setOverrides,
      showOsmFootprintsDebug: s.showOsmFootprintsDebug,
      sharedMasksEnabled: s.sharedMasksEnabled,
      terrainEnabled: s.terrainEnabled,
      continuousBenchmark: s.continuousBenchmark,
    }))
  );

  const t = getLocaleStrings(locale);

  // Initialize runtime config from URL/env once
  useEffect(() => {
    const cfg = resolveRuntimeConfig();
    setCityId(cfg.cityId);
    setLocale(cfg.locale);
    setDebugMode(cfg.debugMode);
    setContinuousBenchmark(cfg.continuousBenchmark);
    setReducedMotion(cfg.prefersReducedMotion);
    setInitialized(true);
  }, [setCityId, setLocale, setDebugMode, setContinuousBenchmark, setReducedMotion]);

  // Load city manifest, chunks index, pedestrian graph, landmarks & initialize MapLibre + Three.js
  useEffect(() => {
    if (!initialized || !mapContainerRef.current) return;

    let cancelled = false;
    setBootError(null);

    const catalogEntry =
      CITY_CATALOG.find((c) => c.id === cityId) ?? CITY_CATALOG[0];
    const cfg = resolveRuntimeConfig();

    const cleanupCurrent = () => {
      selectPlace(undefined);
      for (const m of landmarkMarkersRef.current.values()) m.marker.remove();
      landmarkMarkersRef.current.clear();
      regionalMarkerRef.current?.remove();
      regionalMarkerRef.current = null;
      syncMarkerRef.current = null;
      drive(undefined);chooseCar(false);setTour(undefined);setFlight(undefined);setInsideAbbey(false);
      worldRef.current = null;
      coordinatorRef.current = null;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };

    const boot = async () => {
      try {
        const parsedManifest = CityManifestSchema.parse(
          await fetchJson(catalogEntry.manifestUrl, 'Manifest')
        );

        const [chunkIdxJson, walkJson, lmJson] = await Promise.all([
          fetchJson(parsedManifest.chunkIndexUrl, 'Chunk index'),
          fetchJson(parsedManifest.walkGraphUrl, 'Walk graph'),
          fetchJson(parsedManifest.landmarkManifestUrl, 'Landmarks'),
        ]);

        const chunkIndex = ChunkIndexSchema.parse(chunkIdxJson);
        const walkGraph = WalkGraphSchema.parse(walkJson);
        const landmarkManifest = LandmarkManifestSchema.parse(lmJson);

        let initialOverrides: Record<string, BuildingOverride> = {};
        if (parsedManifest.overridesUrl) {
          try {
            const ovRes = await fetch(parsedManifest.overridesUrl);
            if (ovRes.ok) {
              const parsedOv = CityOverridesFileSchema.parse(await ovRes.json());
              initialOverrides = parsedOv.overrides;
            }
          } catch {
            // Optional overrides file
          }
        }

        if (cancelled || !mapContainerRef.current) return;

        setManifest(parsedManifest);
        setLandmarks(landmarkManifest.landmarks);
        setOverrides(initialOverrides);
        document.title = `WanderPop — ${parsedManifest.cityName}`;

        const regCam = parsedManifest.regionalCamera;
        let style=buildPaperMapStyle(cfg.vectorTileUrl);
        let regionalOnly=false;
        if(cityId==='alcobaca' && cfg.vectorTileUrl==='https://tiles.openfreemap.org/planet') {
          try {
            const res=await fetch(cfg.vectorTileUrl,{signal:AbortSignal.timeout(1800)});
            if(!res.ok) throw new Error('Regional tile service unavailable');
            const meta=await res.json();
            if(!meta.tiles?.length) throw new Error('Missing tile URLs');
            style.sources.openmaptiles={type:'vector',tiles:meta.tiles,minzoom:meta.minzoom??0,maxzoom:meta.maxzoom??14,
              attribution:'© OpenStreetMap contributors · OpenFreeMap · OpenMapTiles'};
          } catch {
            regionalOnly=true;
            style=regionalPaperStyle();
          }
        }
        if(cancelled || !mapContainerRef.current) return;
        if(cityId==='alcobaca')addPaperRelief(style,regionalOnly);
        const map = new maplibregl.Map({
          container: mapContainerRef.current,
          pixelRatio:mapDensity(),
          style,
          center: [regCam.center.lon, regCam.center.lat],
          zoom: regCam.zoom,
          pitch: regCam.pitch,
          bearing: regCam.bearing,
          minZoom: cityId==='alcobaca'?6:8.5,
          maxZoom: 22.35,
          maxPitch: 85.5,
          attributionControl: false,
          canvasContextAttributes: { antialias: !touchDisplay() },
        });
        mapRef.current = map;
        // Handle orientation changes, split screen and moving across displays.
        let resizing=0;
        const viewport=map.getContainer();
        let previousWidth=viewport.clientWidth,previousHeight=viewport.clientHeight;
        const resize=()=>{
          cancelAnimationFrame(resizing);
          resizing=requestAnimationFrame(()=>{
            const ratio=mapDensity();
            if(map.getPixelRatio()!==ratio)map.setPixelRatio(ratio);
            else map.resize();
            // Reframe a preset on rotation without undoing a user's pan or zoom.
            for(const view of abbeyViews){
              const [,,lon,lat,,pitch,bearing]=view;
              const fit=abbeyZoom(view,viewport.clientWidth,viewport.clientHeight);
              const previousFit=abbeyZoom(view,previousWidth,previousHeight);
              if(fit!==previousFit && !map.isMoving() && Math.abs(map.getZoom()-previousFit)<.01 &&
                Math.abs(map.getPitch()-pitch)<.01 && Math.abs(map.getBearing()-bearing)<.01 &&
                map.getCenter().distanceTo(new maplibregl.LngLat(lon,lat))<1){
                map.jumpTo({zoom:fit});
              }
            }
            previousWidth=viewport.clientWidth;
            previousHeight=viewport.clientHeight;
          });
        };
        window.addEventListener('resize',resize);
        map.once('remove',()=>{
          cancelAnimationFrame(resizing);
          window.removeEventListener('resize',resize);
        });

        map.addControl(
          new maplibregl.AttributionControl({ compact: true }),
          'bottom-left'
        );

        map.on('webglcontextlost', () => {
          setWebglFailed(true);
        });

        const coordinator = new CameraCoordinator(map, parsedManifest);
        coordinatorRef.current = coordinator;

        const worldLayer = new CityWorldLayer(
          parsedManifest,
          chunkIndex,
          walkGraph,
          landmarkManifest.landmarks,
          initialOverrides,
          {
            onBuildingPicked: (b) => setSelectedBuilding(b),
            onPlace:openPlace,
            onBalloon:fly,
            onSurprise:k=>{
              setPlaying(k);
              if(k==='bells'||k==='castle')book.collect(k);
              if(k==='bells'){selectPlace(undefined);invite('both')}
              const target=k&&({castle:'castle',boat:'garden',football:'stadium',tennis:'tennis',cafe:'artur'} as Partial<Record<Surprise,string>>)[k];
              if(target)openPlace(target);
            },
            onDiscovery:id=>{
              if(id==='love'){selectPlace(undefined);invite('love')}
              else book.collect(id);
            },
          },
          { buildingMode: cfg.buildingMode }
        );
        worldRef.current = worldLayer;
        worldLayer.setHintsVisible(hintsRef.current);
        worldLayer.setAmbient(ambient);
        worldLayer.setClouds(clouds);

        map.on('load', async () => {
          if (cancelled) return;

          // Optional Concelho de Alcobaça raised paper cutout overlay
          if (parsedManifest.regionalOverlayUrl) {
            try {
              const ovRes = await fetch(parsedManifest.regionalOverlayUrl);
              if (ovRes.ok) {
                const geojson = await ovRes.json();
                map.addSource('regional-paper-overlay', {
                  type: 'geojson',
                  data: geojson,
                });
                map.addLayer(
                  {
                    id: 'concelho-paper-shadow',
                    type: 'line',
                    source: 'regional-paper-overlay',
                    filter: ['==', ['get', 'kind'], 'municipality'],
                    maxzoom: 14.2,
                    paint: {
                      'line-color': '#9B876A',
                      'line-width': 6,
                      'line-blur': 4,
                      'line-translate': [3, 4],
                      'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.45, 14.2, 0],
                    },
                  },
                  'road-secondary-casing'
                );
                map.addLayer(
                  {
                    id: 'concelho-paper-cutout',
                    type: 'fill',
                    source: 'regional-paper-overlay',
                    filter: ['==', ['get', 'kind'], 'municipality'],
                    maxzoom: 14.2,
                    paint: {
                      'fill-color': '#F4EBD7',
                      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.55, 14.2, 0],
                    },
                  },
                  'road-secondary-casing'
                );
                map.addLayer(
                  {
                    id: 'concelho-paper-edge',
                    type: 'line',
                    source: 'regional-paper-overlay',
                    filter: ['==', ['get', 'kind'], 'municipality'],
                    maxzoom: 14.2,
                    paint: {
                      'line-color': '#FAF4E6',
                      'line-width': 2.2,
                      'line-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.85, 14.2, 0],
                    },
                  },
                  'road-secondary-casing'
                );
              }
            } catch {
              // Non-fatal regional overlay
            }
          }

          // Add Three.js custom layer in the same WebGL context
          map.addLayer(worldLayer);

          // Load original OSM building footprints overlay for ?debug=true spatial verification
          if (parsedManifest.osmFootprintsUrl) {
            try {
              const fpRes = await fetch(parsedManifest.osmFootprintsUrl);
              if (fpRes.ok) {
                const fpGeo = await fpRes.json();
                map.addSource('debug-osm-footprints', {
                  type: 'geojson',
                  data: fpGeo,
                });
                map.addLayer(
                  {
                    id: 'debug-osm-footprints-fill',
                    type: 'fill',
                    source: 'debug-osm-footprints',
                    layout: {
                      visibility: useWanderPopStore.getState().showOsmFootprintsDebug
                        ? 'visible'
                        : 'none',
                    },
                    paint: {
                      // QA: blue = OSM, orange = Overture gap-fill, magenta = measured
                      // from DGT LiDAR, grey = not rendered (no raised surface in LiDAR)
                      'fill-color': [
                        'case',
                        ['==', ['get', 'rendered'], false],
                        '#8a8a8a',
                        ['==', ['get', 'footprintSource'], 'overture'],
                        '#f08c00',
                        ['==', ['get', 'footprintSource'], 'lidar'],
                        '#e64980',
                        '#00b4d8',
                      ],
                      'fill-opacity': 0.22,
                    },
                  },
                  worldLayer.id
                );
                map.addLayer(
                  {
                    id: 'debug-osm-footprints-line',
                    type: 'line',
                    source: 'debug-osm-footprints',
                    layout: {
                      visibility: useWanderPopStore.getState().showOsmFootprintsDebug
                        ? 'visible'
                        : 'none',
                    },
                    paint: {
                      'line-color': [
                        'case',
                        ['==', ['get', 'rendered'], false],
                        '#6b6b6b',
                        ['==', ['get', 'footprintSource'], 'overture'],
                        '#c25e00',
                        ['==', ['get', 'footprintSource'], 'lidar'],
                        '#a61e4d',
                        '#0077b6',
                      ],
                      'line-width': 2.2,
                    },
                  },
                  worldLayer.id
                );
              }
            } catch {
              // Optional debug overlay
            }

            // LiDAR audit: raised planar surfaces with no footprint (possible missing buildings)
            try {
              const qaRes = await fetch(
                `/city-data/${parsedManifest.cityId}/qa_uncovered_ndsm.geojson`
              );
              if (qaRes.ok && !cancelled) {
                map.addSource('debug-qa-uncovered', { type: 'geojson', data: await qaRes.json() });
                map.addLayer(
                  {
                    id: 'debug-qa-uncovered-fill',
                    type: 'fill',
                    source: 'debug-qa-uncovered',
                    layout: {
                      visibility: useWanderPopStore.getState().showOsmFootprintsDebug
                        ? 'visible'
                        : 'none',
                    },
                    paint: { 'fill-color': '#e03131', 'fill-opacity': 0.45 },
                  },
                  worldLayer.id
                );
              }
            } catch {
              // Optional QA overlay
            }
          }

          // Add recurring traveler marker at regional scale (fades out cleanly as 3D traveler scales in)
          const regMarkerEl = createRegionalTravelerSvg(
            getLocaleStrings(useWanderPopStore.getState().locale).regionalTravelerAria
          );
          regMarkerEl.dataset.place=parsedManifest.cityName;
          const enterCity = () => {
            const startPose=worldLayer.routeFollower.getPose().atEnd?
              worldLayer.restartWalkOnly():worldLayer.routeFollower.getPose();
            worldLayer.queueReveal();
            coordinator.beginApproachToCity({
              lon: startPose.lon,
              lat: startPose.lat,
            });
          };
          regMarkerEl.addEventListener('click', enterCity);
          regMarkerEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              enterCity();
            }
          });

          const regMarker = new maplibregl.Marker({
            element: regMarkerEl,
            anchor: 'bottom',
          })
            .setLngLat([parsedManifest.mapOrigin.lon, parsedManifest.mapOrigin.lat])
            .addTo(map);
          regionalMarkerRef.current = regMarker;

          // Synchronize regional marker visibility so ONLY ONE traveler is ever visible
          // Runs on every map 'move' (each follow frame), so only touch the DOM when a
          // value actually changes to avoid ~120 style writes/recalcs per second.
          let lastVisKey = '';
          const syncRegionalMarkerVisibility = () => {
            const z = map.getZoom();
            const st = useWanderPopStore.getState();
            const vis = computeTravelerVisibility(z, st.journeyState);
            const opacity = String(Math.round(vis.regionalOpacity * 100) / 100);
            const pointer =
              vis.showRegional2d && vis.regionalOpacity > 0.15 ? 'auto' : 'none';
            const key = `${opacity}|${vis.showRegional2d}|${pointer}`;
            if (key === lastVisKey) return;
            lastVisKey = key;
            regMarkerEl.style.opacity = opacity;
            regMarkerEl.style.display = vis.showRegional2d ? '' : 'none';
            regMarkerEl.style.visibility = vis.showRegional2d ? 'visible' : 'hidden';
            regMarkerEl.style.pointerEvents = pointer;
            regMarkerEl.setAttribute('aria-hidden', String(!vis.showRegional2d));
          };
          syncMarkerRef.current = syncRegionalMarkerVisibility;
          map.on('zoom', syncRegionalMarkerVisibility);
          let macro=false;
          let near=false;
          const syncLens=()=>{
            const z=map.getZoom(),p=map.getPitch(),next=z>17&&z<20.5&&p<69;
            if(macro!==next){macro=next;setCloseUp(next)}
            if(near!==(p>=70)){near=!near;setStreet(near)}
          };
          map.on('zoom',syncLens);
          map.on('pitch',syncLens);
          map.on('zoomend',()=>{
            const st=useWanderPopStore.getState();
            if(cityId!=='alcobaca')return;
            if(map.getZoom()>=16.25 && st.journeyState==='REGIONAL_EXPLORE'){
              if(st.routeStatus==='WALKING')st.pauseWalk('map');
              st.setCameraFollowsTraveler(false);
              st.setJourneyState('CITY_WALK');
            }else if(map.getZoom()<13.4 && st.journeyState==='CITY_WALK'){
              st.setSelectedBuilding(null);
              st.resetWalkToIdle();
              st.setJourneyState('REGIONAL_EXPLORE');
            }
          });
          map.on('move', syncRegionalMarkerVisibility);
          map.on('moveend', syncRegionalMarkerVisibility);
          if(cityId==='alcobaca'){
            const streets=streetGuide(walkGraph,worldLayer.projection);
            guide.current=streets;
            const discover=(lon:number,lat:number)=>{
              if(reading.current||map.getZoom()<16.25)return;
              const {x,y}=worldLayer.projection.lonLatToLocal(lon,lat,0);
              if(Math.abs(x)>1500||Math.abs(y)>1550)return;
              if(clock.current>=19.75)book.collect('night');
              const stamp=visitStamp(x,y,map.getZoom());
              if(stamp)book.collect(stamp);
              if(map.getZoom()>=17.3){
                const name=streets.at(x,y);
                if(name)book.collect('streets',name);
              }
            };
            map.on('moveend',()=>{const c=map.getCenter();discover(c.lng,c.lat)});
            map.on('click',e=>discover(e.lngLat.lng,e.lngLat.lat));
          }
          syncRegionalMarkerVisibility();

          // Click on walkable street in city mode -> walk there; Alt+Click in debug -> pick building
          map.on('click', (e) => {
            const st = useWanderPopStore.getState();
            if (st.debugMode && e.originalEvent.altKey) {
              worldLayer.pickBuildingAtScreen(
                e.originalEvent.clientX,
                e.originalEvent.clientY
              );
              return;
            }
            if (st.journeyState === 'CITY_WALK' || st.journeyState === 'LANDMARK_FOCUS') {
              setRouteUnavailable(false);
              const picked=map.getZoom()>=16.25 && worldLayer.pickBuildingAtScreen(e.originalEvent.clientX,e.originalEvent.clientY,true);
              if(map.getZoom()>=16.25&&worldLayer.played)return;
              selectPlace(undefined);
              if(picked) {
                st.pauseWalk('inspect');
                const lm=st.landmarks.find(l=>l.buildingIds?.includes(picked.id));
                if(lm) { st.setSelectedBuilding(null); coordinator.focusOnLandmark(lm); }
                else st.closeLandmarkPanel();
                return;
              }
              st.setSelectedBuilding(null);
              if (st.activeLandmarkId) {
                st.closeLandmarkPanel();
              }
              const target=map.getZoom()>=16.25 ? worldLayer.streetTarget : null;
              const site=target && st.landmarks.find(l=>!l.buildingIds?.length &&
                Math.hypot((l.position.lon-target.lon)*85842,(l.position.lat-target.lat)*111319)<l.footprintRadiusM);
              if(site){coordinator.focusOnLandmark(site);return}
              setRouteUnavailable(!worldLayer.walkToLonLat(target?.lon??e.lngLat.lng, target?.lat??e.lngLat.lat));
            }
          });
          // Shared links use the same one-based numbers printed in the Views menu.
          const index=Number(new URLSearchParams(location.search).get('view'))-1;
          if(!cancelled && cityId==='alcobaca' && Number.isInteger(index) && views[index])visit(views[index]);
        });
      } catch (err) {
        if (!cancelled) {
          console.error('[WanderPop] Boot error:', err);
          setBootError(err instanceof Error ? err.message : String(err));
        }
      }
    };

    cleanupCurrent();
    void boot();

    return () => {
      cancelled = true;
      cleanupCurrent();
    };
  }, [
    initialized,
    cityId,
    setManifest,
    setLandmarks,
    setOverrides,
    setSelectedBuilding,
    setWebglFailed,
  ]);

  // Toggle original OSM footprint debug overlay visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const vis = showOsmFootprintsDebug ? 'visible' : 'none';
    if (map.getLayer('debug-osm-footprints-fill')) {
      map.setLayoutProperty('debug-osm-footprints-fill', 'visibility', vis);
    }
    if (map.getLayer('debug-osm-footprints-line')) {
      map.setLayoutProperty('debug-osm-footprints-line', 'visibility', vis);
    }
    if (map.getLayer('debug-qa-uncovered-fill')) {
      map.setLayoutProperty('debug-qa-uncovered-fill', 'visibility', vis);
    }
  }, [showOsmFootprintsDebug]);

  // Repaint immediately when toggling 512px shared RGBA masks, terrain, or continuous benchmark
  useEffect(() => {
    mapRef.current?.triggerRepaint();
  }, [sharedMasksEnabled, terrainEnabled, continuousBenchmark]);

  // Re-sync 2D regional marker visibility whenever journeyState changes
  useEffect(() => {
    syncMarkerRef.current?.();
  }, [journeyState]);

  // Synchronize discreet landmark markers (appear ONLY on approach, NEVER auto-open info panel)
  useEffect(() => {
    const map = mapRef.current;
    const coordinator = coordinatorRef.current;
    if (!map || !coordinator) return;

    const currentMarkers = landmarkMarkersRef.current;
    const visibleSet = new Set(visibleLandmarkIds);

    // Remove markers no longer in range, or built for a different language
    for (const [id, entry] of currentMarkers.entries()) {
      if (!visibleSet.has(id) || entry.locale !== locale) {
        entry.marker.remove();
        currentMarkers.delete(id);
      }
    }

    // Add newly visible (or re-localized) markers
    const strings = getLocaleStrings(locale);
    for (const lm of landmarks) {
      if (!visibleSet.has(lm.id)) continue;
      if (currentMarkers.has(lm.id)) continue;

      const label = lm.name[locale];
      const el = createLandmarkMarkerEl(
        lm,
        label,
        strings.landmarkMarkerAria(label),
        () => {
          coordinator.focusOnLandmark(lm);
        }
      );
      const marker = new maplibregl.Marker({ element: el, anchor: 'left' })
        .setLngLat([lm.position.lon, lm.position.lat])
        .addTo(map);
      currentMarkers.set(lm.id, { marker, locale });
    }
  }, [visibleLandmarkIds, landmarks, locale]);

  // Keep the regional traveler pin's accessible name in the current language
  useEffect(() => {
    regionalMarkerRef.current
      ?.getElement()
      .setAttribute('aria-label', t.regionalTravelerAria);
  }, [t]);

  const handleExploreCity = useCallback(() => {
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    if (!world || !coord) return;
    if (world.routeFollower.getPose().atEnd) {
      world.restartWalkOnly();
    }
    const pose = world.routeFollower.getPose();
    world.queueReveal();
    coord.beginApproachToCity({ lon: pose.lon, lat: pose.lat });
  }, []);

  const handleReturnRegional = useCallback(() => {
    useWanderPopStore.getState().setSelectedBuilding(null);
    coordinatorRef.current?.returnToRegional();
  }, []);

  const handleToggleWalk = useCallback(() => {
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    const st = useWanderPopStore.getState();

    if (st.routeStatus === 'WALKING') {
      st.pauseWalk('user');
      mapRef.current?.triggerRepaint();
      return;
    }

    if (st.routeStatus === 'COMPLETED' && world) {
      const startPose = world.restartWalkOnly();
      st.startWalk('replay');
      coord?.smoothResumeFollow(
        { lon: startPose.lon, lat: startPose.lat },
        startPose.bearingDeg
      );
      mapRef.current?.triggerRepaint();
      return;
    }

    st.setSelectedBuilding(null);
    st.setCameraFollowsTraveler(true);
    st.resumeWalk('user');
    if (world && coord) {
      const pose = world.routeFollower.getPose();
      coord.smoothResumeFollow({ lon: pose.lon, lat: pose.lat }, pose.bearingDeg);
    }
    mapRef.current?.triggerRepaint();
  }, []);

  const handleRecenter = useCallback(() => {
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    if (!world || !coord) return;
    const pose = world.routeFollower.getPose();
    coord.recenterOnTraveler({ lon: pose.lon, lat: pose.lat }, pose.bearingDeg);
  }, []);

  const handleDemoStreet = useCallback(() => {
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    if (!world || !coord) return;
    useWanderPopStore.getState().setWalkSpeedMultiplier(1);
    const pose = world.startDemoStreet();
    coord.frameDemoStreet({ lon: pose.lon, lat: pose.lat }, pose.bearingDeg);
    useWanderPopStore.getState().startWalk('demo');
    mapRef.current?.triggerRepaint();
  }, []);

  const handleInspectPrototypeHouse = useCallback(async (stageProgress?: number) => {
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    if (!world || !coord) return;
    const coordPt = await world.inspectPrototypeHouse(stageProgress);
    if (coordPt) {
      coord.focusOnPrototypeHouse(coordPt);
      mapRef.current?.triggerRepaint();
    }
  }, []);

  const handleReplayUnfold = useCallback(() => {
    useWanderPopStore.getState().setSelectedBuilding(null);
    const world = worldRef.current;
    const coord = coordinatorRef.current;
    if (!world) return;
    world.replayUnfold();
    useWanderPopStore.getState().startWalk('replay-unfold');
    if (coord) {
      const pose = world.routeFollower.getPose();
      coord.smoothResumeFollow({ lon: pose.lon, lat: pose.lat }, pose.bearingDeg);
    }
    mapRef.current?.triggerRepaint();
  }, []);

  const handleApplyOverride = useCallback(
    (buildingId: string, override: BuildingOverride | undefined) => {
      worldRef.current?.chunkManager.rebuildBuilding(buildingId, override);
      mapRef.current?.triggerRepaint();
    },
    []
  );

  const handleFocusLandmarkById = useCallback(
    (landmarkId: string) => {
      const lm = landmarks.find((l) => l.id === landmarkId);
      if (!lm) return;
      worldRef.current?.openLandmarkImmediate(lm.id);
      coordinatorRef.current?.focusOnLandmark(lm);
      mapRef.current?.triggerRepaint();
    },
    [landmarks]
  );

  useEffect(()=>{
    if(!routeUnavailable) return;
    const timeout=window.setTimeout(()=>setRouteUnavailable(false),3200);
    return ()=>window.clearTimeout(timeout);
  },[routeUnavailable]);
  useEffect(()=>{
    if(journeyState==='REGIONAL_EXPLORE')setHour(14);
  },[journeyState,cityId]);
  useEffect(()=>{clock.current=hour;worldRef.current?.setHour(hour)},[hour]);
  // Keep the car under the pointer until the visitor chooses or cancels.
  useEffect(()=>{worldRef.current?.setAmbient(ambient&&!choosing&&!sport)},[ambient,choosing,sport]);

  const visit=(view:View|readonly [string,string,number,number,number,number,number])=>{
    const map=mapRef.current;
    if(!map)return;
    map.stop();
    setRouteUnavailable(false);
    const st=useWanderPopStore.getState();
    selectPlace(undefined);invite(null);
    const [,,lon,lat,targetZoom,pitch,bearing]=view;
    const {clientWidth:w,clientHeight:h}=map.getContainer();
    const preset=abbeyViews.find(candidate=>candidate===view);
    const zoom=preset?abbeyZoom(preset,w,h):
      targetZoom<7?Math.max(6,Math.min(7.5,Math.log2(Math.max(1,h-148)/10.7))):
      pitch>=70?Math.min(22.35,targetZoom+Math.log2(Math.max(h,320)/660)):
      targetZoom>17?targetZoom+Math.min(0,Math.log2(w/780)*.86):targetZoom;
    st.setSelectedBuilding(null);
    st.closeLandmarkPanel();
    st.setCameraFollowsTraveler(false);
    if(zoom<14)st.resetWalkToIdle();
    else if(st.routeStatus!=='IDLE')st.pauseWalk('view');
    st.setJourneyState(zoom<14?'REGIONAL_EXPLORE':'CITY_WALK');
    const duration=st.prefersReducedMotion?0:Math.abs(map.getZoom()-zoom)>4?3450:2100;
    const center:[number,number]=[lon,lat];
    // On long trips, the LOD promotion already unfolds incoming buildings.
    // Avoid snapping them shut for a second wave after the camera settles.
    if(targetZoom>17 && map.getZoom()>=HOUSE_REVEAL_ZOOM && map.getCenter().distanceTo(new maplibregl.LngLat(lon,lat))<160){
      worldRef.current?.queueReveal(lon,lat);
    }

    map.flyTo({center,zoom,pitch,bearing,duration,curve:1.04,essential:true});
  };

  useEffect(()=>{worldRef.current?.setClouds(clouds)},[clouds]);
  const focusPlace=(p:Place)=>{
    const goal=worldRef.current?.projection.localToLonLat(p.x,p.y);
    if(!goal)return;
    visit(['','',goal.lon,goal.lat,['spar','auchan','despensa'].includes(p.key)?20.15:
      p.key==='hotel'?18.45:p.key==='wine'?18.75:p.group===4||p.group===2||p.key==='panorama'||p.key==='hospital'?18.7:19.25,p.key==='cinema'?35:p.group===4?55:49,p.bearing]);
    openPlace(p.key);
  };
  const walkFreely=()=>{
    const world=worldRef.current,map=mapRef.current;
    if(!world||!map)return;
    map.stop();
    const walk=world.startTour();
    if(!walk){setTourWait(true);setTimeout(()=>setTourWait(false),2400);return}
    const st=useWanderPopStore.getState();
    st.closeLandmarkPanel();st.pauseWalk('free walk');st.setCameraFollowsTraveler(false);
    st.setSelectedBuilding(null);st.setJourneyState('CITY_WALK');
    selectPlace(undefined);invite(null);setTourWait(false);setTour(walk);
  };
  function fly(){
    const world=worldRef.current,map=mapRef.current;
    if(!world||!map)return;
    map.stop();
    const f=world.startFlight();
    if(!f){setTourWait(true);setTimeout(()=>setTourWait(false),2400);return}
    const st=useWanderPopStore.getState();
    st.closeLandmarkPanel();st.pauseWalk('map');st.setCameraFollowsTraveler(false);
    st.setSelectedBuilding(null);st.setJourneyState('CITY_WALK');
    selectPlace(undefined);invite(null);setRouteUnavailable(false);setTourWait(false);setFlight(f);
  }
  const showGarage=()=>{
    mapRef.current?.stop();
    useWanderPopStore.getState().pauseWalk('map');
    useWanderPopStore.getState().setCameraFollowsTraveler(false);
    selectPlace(undefined);invite(null);chooseCar(true);
  };
  const startDrive=(choice:CarChoice)=>{
    chooseCar(false);
    const world=worldRef.current,map=mapRef.current;
    if(!world||!map)return;
    map.stop();
    const driver=world.startDrive(choice);
    if(!driver){waiting(true);setTimeout(()=>waiting(false),2400);return}
    const st=useWanderPopStore.getState();
    st.pauseWalk('map');st.setCameraFollowsTraveler(false);st.setSelectedBuilding(null);
    st.setJourneyState('CITY_WALK');
    invite(null);waiting(false);drive(driver);
  };
  const park=()=>{
    const world=worldRef.current,map=mapRef.current;
    if(!world||!map||!driving)return;
    const {lon,lat}=world.projection.localToLonLat(driving.x,driving.y);
    world.endDrive();drive(undefined);
    map.jumpTo({center:[lon,lat],zoom:19,pitch:52,bearing:map.getBearing()});
  };
  const toggleStreet=()=>{
    const map=mapRef.current;
    if(!map)return;
    map.stop();
    const st=useWanderPopStore.getState();
    st.setCameraFollowsTraveler(false);
    if(!street)overhead.current={zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing(),center:map.getCenter()};
    map.easeTo({...(street?overhead.current:worldRef.current?.streetCamera()??{zoom:21.3,pitch:84}),duration:st.prefersReducedMotion?0:1150});
  };
  const orbit=()=>{
    const map=mapRef.current;
    if(!map)return;
    const st=useWanderPopStore.getState();
    st.pauseWalk('orbit');
    st.setCameraFollowsTraveler(false);
    map.easeTo({bearing:map.getBearing()+96,duration:st.prefersReducedMotion?0:8200,easing:x=>x*x*(3-2*x)});
  };
  function enterAbbey(){
    const world=worldRef.current,map=mapRef.current;
    if(!world||!map||cityId!=='alcobaca')return;
    if(tour){world.endTour();setTour(undefined)}
    map.stop();
    const state=useWanderPopStore.getState();
    state.pauseWalk('abbey');state.setCameraFollowsTraveler(false);
    state.closeLandmarkPanel();state.setSelectedBuilding(null);
    invite(null);selectPlace(undefined);setInsideAbbey(true);
  }
  function leaveAbbey(){
    setInsideAbbey(false);
    mapRef.current?.jumpTo({center:[-8.98028,39.548247],zoom:18.62,pitch:53,bearing:72});
  }
  const beginStory=(id:NonNullable<typeof story>)=>{
    if(!worldRef.current||!mapRef.current)return;
    const st=useWanderPopStore.getState();
    reading.current=true;
    follow.current=st.cameraFollowsTraveler;
    st.setCameraFollowsTraveler(false);
    mapRef.current.stop();
    invite(null);showStory(id);
  };
  const endStory=(finished:boolean)=>{
    if(finished&&story&&story!=='local')book.collect(story);
    showStory(null);
    useWanderPopStore.getState().setCameraFollowsTraveler(follow.current);
  };
  useEffect(()=>{
    if(!story)reading.current=false;
  },[story]);

  const selected=useWanderPopStore(s=>s.selectedBuilding);
  function toggleHints(){
    const next=!hints;
    hintsRef.current=next;
    setHints(next);
    worldRef.current?.setHintsVisible(next);
    if(next&&(mapRef.current?.getZoom()??0)<14.4)visit(views[2]);
  }
  const activeLandmark =
    landmarks.find((l) => l.id === activeLandmarkId) ?? null;

  return (
    <div className={'wp-shell'+(playing?' wp-playing':'')+(story?' wp-reading':'')+(driving||tour||flight||insideAbbey?' wp-driving':'')}>
      {insideAbbey&&worldRef.current&&<React.Suspense fallback={<div className="wp-drive"><button onClick={leaveAbbey}>↩ {locale==='en'?'Square':'Praça'}</button></div>}>
        <AbbeyVisit world={worldRef.current} en={locale==='en'} hour={hour} muted={muted} exit={leaveAbbey}/>
      </React.Suspense>}
      {flight&&worldRef.current&&<Flight world={worldRef.current} flight={flight} en={locale==='en'}
        exit={()=>{worldRef.current?.endFlight();setFlight(undefined)}}/>}
      {choosing&&worldRef.current&&<Garage world={worldRef.current} en={locale==='en'} choose={startDrive} close={()=>chooseCar(false)}/>}
      {tour&&worldRef.current&&<Walk world={worldRef.current} tour={tour} en={locale==='en'} enter={cityId==='alcobaca'?enterAbbey:undefined}
        exit={()=>{worldRef.current?.endTour();setTour(undefined)}}/>}
      {driving&&worldRef.current&&<Drive world={worldRef.current} d={driving} exit={park} en={locale==='en'}/>}
      {sport&&<React.Suspense fallback={null}><Sports sport={sport} muted={muted} en={locale==='en'} exit={()=>playSport(undefined)}/></React.Suspense>}
      {place&&!sport&&!story&&!driving&&!letter&&cityId==='alcobaca'&&<PlaceCard enter={enterAbbey} key={place.key} place={place} en={locale==='en'} close={()=>selectPlace(undefined)} read={beginStory} preview={k=>worldRef.current?.play(k)} play={k=>{
        mapRef.current?.stop();
        useWanderPopStore.getState().pauseWalk('map');
        playSport(k);
      }}/>}
      {letter&&cityId==='alcobaca'&&!story&&<div className="wp-envelope">
        <div>
        {letter==='both'&&<button data-testid="enter-abbey" onClick={enterAbbey}><Token icon="door"/>
          <span>{locale==='en'?'Enter monastery':'Entrar no Mosteiro'}<small>{locale==='en'?'Explore 10 rooms':'Explorar 10 espaços'}</small></span></button>}
        <button className={letter==='both'?'wp-charter':''} onClick={()=>beginStory('love')}><i aria-hidden="true"><b>♥</b></i>
          <span>Pedro &amp; Inês<small>{locale==='en'?'Open letter · 1 min':'Abrir carta · 1 min'}</small></span>
        </button>
        {letter==='both'&&<button className="wp-charter" onClick={()=>beginStory('founding')}>
          <i aria-hidden="true"><b>♛</b></i>
          <span>{locale==='en'?'The Founding':'A Fundação'}<small>1153 · {locale==='en'?'Open charter':'Abrir carta'}</small></span>
        </button>}
        </div>
        <button aria-label={locale==='en'?'Dismiss letter':'Dispensar carta'} onClick={()=>invite(null)}>×</button>
      </div>}
      {story&&mapRef.current&&worldRef.current&&<React.Suspense fallback={<button className="wp-envelope" onClick={()=>endStory(false)}>WanderPop … ×</button>}>
        <Story id={story} place={story==='local'?place:undefined} map={mapRef.current} world={worldRef.current} hour={hour} en={locale==='en'} muted={muted}
          still={useWanderPopStore.getState().prefersReducedMotion} exit={endStory}/>
      </React.Suspense>}
      <BookLogo title={t.appTitle} city={manifest?.cityName}/>
      <MapTools en={locale==='en'} hints={hints} toggle={cityId==='alcobaca'&&manifest&&!webglFailed&&
        !insideAbbey&&!tour&&!driving&&!flight&&!choosing&&!story&&!sport?toggleHints:undefined}/>
      {/* Keep stamp notifications independent of the backpack */}
          {manifest&&cityId==='alcobaca'&&!webglFailed&&<Passport opener={passport} book={book} en={locale==='en'} go={k=>{
            const world=worldRef.current;
            if(!world)return;
            if(k==='founding'){
              if((mapRef.current?.getZoom()??0)<16.25){visit(views[3]);invite('both')}
              else beginStory(k);
              return;
            }
            if(k==='photo'){
              const map=mapRef.current;
              if(map)void postcard(map).then(url=>{setKeepsake(url);book.collect('photo')},()=>setKeepsake('error'));
              return;
            }
            if(k==='night'){
              setHour(21);
              if((mapRef.current?.getZoom()??0)<16.25)visit(views[2]);
              return;
            }
            if(k==='streets'){
              const point=guide.current?.next(book.known.current.streets);
              if(!point){visit(views[5]);return}
              const {lon,lat}=world.projection.localToLonLat(point.x,point.y);
              visit(['Rua','Street',lon,lat,19.6,48,0]);
              return;
            }
            const destination={monastery:38,castle:9,apple:16,love:13,garden:10,bells:38};
            visit(views[destination[k]]);
          }}/>}


      {keepsake&&<Keepsake content={keepsake} en={locale==='en'} close={()=>setKeepsake('')}/>}
      {/* Main interactive MapLibre + Three.js viewport */}
      <main className="wp-viewport" aria-label={t.mapViewportLabel}>
        <div ref={mapContainerRef} className="wp-map-canvas" />
        <div aria-hidden="true" className={`wp-lens ${closeUp?'wp-macro':''} ${hour>=19.75?'wp-dusk':''}`}/>
        {!insideAbbey&&<Views alcobaca={!!manifest&&cityId==='alcobaca'&&!webglFailed} sound={!muted} count={book.collected.length}
            onPassport={manifest&&cityId==='alcobaca'&&!webglFailed?()=>passport.current?.():undefined}
            onLanguage={()=>setLocale(locale==='pt-PT'?'en':'pt-PT')} onAbout={()=>setAboutOpen(true)}
            journey={choose=><JourneyMenu onReturnRegional={choose(handleReturnRegional)} onToggleWalk={choose(handleToggleWalk)}
              onRecenter={choose(handleRecenter)} onReplayUnfold={choose(handleReplayUnfold)}/>}
            onPlace={focusPlace} onWalk={walkFreely} onDrive={showGarage} onFly={fly} en={locale==='en'} city={journeyState==='CITY_WALK'||journeyState==='LANDMARK_FOCUS'||journeyState==='PAUSED'}
            onSound={on=>{mute(!on);worldRef.current?.surprises.sound(on)}}
            clouds={clouds} onClouds={setClouds} street={street} onStreet={toggleStreet}
            hour={hour} onHour={setHour} ambient={ambient} onAmbient={()=>setAmbient(!ambient)} onView={visit} onOrbit={orbit}/>}

        {tourWait&&<aside className="wp-building" role="status">{locale==='en'?'Wait for the city to load and try again.':'Aguarde pelo carregamento da cidade e tente novamente.'}</aside>}
        {driveWait&&<aside className="wp-building" role="status">{locale==='en'?'Zoom in and wait for roads to load.':'Aproxime a vista e aguarde pelas estradas.'}</aside>}
        {routeUnavailable && journeyState==='CITY_WALK' && (
          <aside className="wp-building" role="status">{locale==='en'?'No walking route here. Try a nearby street.':'Sem percurso pedonal. Escolha uma rua próxima.'}</aside>
        )}
        {selected && !activeLandmark && journeyState==='CITY_WALK' && (
          <aside className="wp-building" aria-live="polite">
            <button onClick={()=>setSelectedBuilding(null)} aria-label={locale==='en'?'Close':'Fechar'}>×</button>
            <strong>{selected.name || (locale==='en'?'Building in Alcobaça':'Edifício em Alcobaça')}</strong>
            <div>{selected.heightSource==='measured'?'':'≈ '}{selected.heightM.toFixed(1)} m · {Math.round(selected.areaM2??0)} m² · {selected.footprintSource?.toUpperCase()}</div>
          </aside>
        )}
        {bootError && (
          <div className="wp-error-banner" role="alert">
            {bootError}
          </div>
        )}

        {webglFailed && (
          <div className="wp-fallback-overlay" role="region">
            <h2>{t.webglFallbackTitle}</h2>
            <p>{t.webglFallbackBody}</p>
            <ul>
              {landmarks.map((lm) => (
                <li key={lm.id}>
                  <strong>{lm.info[locale].title}</strong> —{' '}
                  {lm.info[locale].description}
                </li>
              ))}
            </ul>
          </div>
        )}

        {!insideAbbey&&!flight&&<MapControls
          onAdjustView={(bearing, pitch) => {
            const map = mapRef.current;
            if (!map) return;
            const st = useWanderPopStore.getState();
            if (st.isWalking) st.pauseWalk('orbit');
            if (st.cameraFollowsTraveler) st.setCameraFollowsTraveler(false);
            map.jumpTo({bearing: map.getBearing() + bearing, pitch: map.getPitch() + pitch});
          }}
          onZoomIn={() => coordinatorRef.current?.zoomIn()}
          onZoomOut={() => coordinatorRef.current?.zoomOut()}
          onExploreCity={handleExploreCity}
          onPause={handleToggleWalk}
        />}

        <MonumentInfoPanel
          landmark={activeLandmark}
          onClose={closeLandmarkPanel}
        />

        <PerformanceHUD
          onApplyOverride={handleApplyOverride}
          onFocusLandmark={handleFocusLandmarkById}
          onDemoStreet={handleDemoStreet}
          onInspectPrototype={handleInspectPrototypeHouse}
        />
      </main>

      <AboutModal onSelectCity={(id) => setCityId(id)} />
    </div>
  );
};



const Sports=React.lazy(()=>import('@/components/Sports'));
