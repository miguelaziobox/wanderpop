import type { Map as MapLibreMap } from 'maplibre-gl';
import type { CityManifest, LandmarkRecord } from '@/schemas/citySchema';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import { LocalGeoProjection } from '@/geo/projections';

/**
 * Coordinates continuous camera flights between:
 *   REGIONAL_EXPLORE -> REGIONAL_APPROACH -> CITY_TRANSITION -> CITY_WALK <-> LANDMARK_FOCUS
 * Every transition is interruptible by user drag/zoom and honors prefers-reduced-motion.
 */
export class CameraCoordinator {
  private map: MapLibreMap;
  private manifest: CityManifest;
  private activeTransitionTimer: number | null = null;

  constructor(map: MapLibreMap, manifest: CityManifest) {
    this.map = map;
    this.manifest = manifest;

    // Allow manual user pan/rotate/pitch to smoothly interrupt camera follow without
    // corruption (otherwise the per-frame follow lerp fights the user's gesture).
    const detachFollow = () => {
      const store = useWanderPopStore.getState();
      if (store.cameraFollowsTraveler && store.journeyState === 'CITY_WALK') {
        store.setCameraFollowsTraveler(false);
      }
      this.clearTimers();
    };
    this.map.on('dragstart', detachFollow);
    this.map.on('zoomstart',e=>{if(e.originalEvent)detachFollow()});
    // rotate/pitch events also fire for programmatic easeTo/flyTo; only react to the user.
    this.map.on('rotatestart', (e) => {
      if (e.originalEvent) detachFollow();
    });
    this.map.on('pitchstart', (e) => {
      if (e.originalEvent) detachFollow();
    });
  }

  private clearTimers(): void {
    if (this.activeTransitionTimer !== null) {
      window.clearTimeout(this.activeTransitionTimer);
      this.activeTransitionTimer = null;
    }
  }

  /**
   * Uninterrupted regional-to-city camera descent (no cut, no scene swap).
   */
  beginApproachToCity(entryCoord: { lon: number; lat: number }): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    const reduced = store.prefersReducedMotion;
    const entry = this.manifest.cityEntryCamera;

    store.setJourneyState('REGIONAL_APPROACH');
    store.setCameraFollowsTraveler(false);
    store.resetWalkToIdle();

    if (reduced) {
      this.map.jumpTo({
        center: [entryCoord.lon, entryCoord.lat],
        zoom: this.manifest.cityId==='alcobaca'?19.55:entry.zoom,
        pitch: this.manifest.cityId==='alcobaca'?55:entry.pitch,
        bearing: entry.bearing,
      });
      store.setJourneyState('CITY_WALK');
      return;
    }

    // Single smooth continuous flyTo from Oeste regional map down into oblique city street
    this.map.flyTo({
      center: [entryCoord.lon, entryCoord.lat],
      zoom: this.manifest.cityId==='alcobaca'?19.55:entry.zoom,
      pitch: this.manifest.cityId==='alcobaca'?55:entry.pitch,
      bearing: entry.bearing,
      duration: 4450,
      easing: t=>t*t*(3-2*t),
      curve: 1.14,
      essential: true,
    });

    this.activeTransitionTimer = window.setTimeout(() => {
      const cur = useWanderPopStore.getState();
      if (cur.journeyState === 'REGIONAL_APPROACH') {
        cur.setJourneyState('CITY_TRANSITION');
      }
    }, 2750);

    this.map.once('moveend', () => {
      const cur = useWanderPopStore.getState();
      if (
        cur.journeyState === 'REGIONAL_APPROACH' ||
        cur.journeyState === 'CITY_TRANSITION'
      ) {
        cur.setJourneyState('CITY_WALK');
        this.map.triggerRepaint();
      }
    });
  }

  returnToRegional(): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    store.closeLandmarkPanel();
    store.resetWalkToIdle();
    store.setJourneyState('REGIONAL_EXPLORE');

    const reg = this.manifest.regionalCamera;
    this.map.flyTo({
      center: [reg.center.lon, reg.center.lat],
      zoom: reg.zoom,
      pitch: reg.pitch,
      bearing: reg.bearing,
      duration: store.prefersReducedMotion ? 0 : 2200,
      curve: 1.25,
      essential: true,
    });
  }

  focusOnLandmark(landmark: LandmarkRecord): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    store.openLandmarkPanel(landmark.id);
    store.setCameraFollowsTraveler(false);

    if (landmark.cameraFocus) {
      const cf = landmark.cameraFocus;
      this.map.easeTo({
        center: [cf.center.lon, cf.center.lat],
        zoom: cf.zoom,
        pitch: cf.pitch,
        bearing: cf.bearing,
        duration: store.prefersReducedMotion ? 0 : 900,
        essential: true,
      });
    }
  }

  recenterOnTraveler(
    coord: { lon: number; lat: number },
    bearingDeg?: number
  ): void {
    const store = useWanderPopStore.getState();
    store.setCameraFollowsTraveler(true);
    this.map.easeTo({
      center: [coord.lon, coord.lat],
      zoom: Math.max(this.map.getZoom(), 19.15),
      pitch: 55,
      ...(bearingDeg !== undefined ? { bearing: bearingDeg - 16 } : {}),
      duration: store.prefersReducedMotion ? 0 : 750,
    });
  }

  frameDemoStreet(coord: { lon: number; lat: number }, bearingDeg: number): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    store.startWalk('demo');
    store.setCameraFollowsTraveler(true);
    this.map.jumpTo({
      center: [coord.lon, coord.lat],
      zoom: 19.25,
      pitch: 55,
      bearing: bearingDeg - 16,
    });
  }

  smoothResumeFollow(
    coord: { lon: number; lat: number },
    bearingDeg: number
  ): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    store.setCameraFollowsTraveler(true);
    const cur = this.map.getCenter();
    const distM = LocalGeoProjection.haversineDistanceM(
      cur.lng,
      cur.lat,
      coord.lon,
      coord.lat
    );
    if (distM > 20 || this.map.getZoom() < 17.5) {
      this.map.easeTo({
        center: [coord.lon, coord.lat],
        zoom: Math.max(this.map.getZoom(), 18.85),
        pitch: Math.max(this.map.getPitch(), 60),
        bearing: bearingDeg - 16,
        duration: store.prefersReducedMotion ? 0 : 650,
        essential: true,
      });
    }
  }

  focusOnPrototypeHouse(coord: { lon: number; lat: number }): void {
    this.clearTimers();
    const store = useWanderPopStore.getState();
    store.closeLandmarkPanel();
    store.setJourneyState('CITY_WALK');
    store.setCameraFollowsTraveler(false);
    store.pauseWalk('inspect');
    this.map.easeTo({
      center: [coord.lon, coord.lat],
      zoom: 19.85,
      pitch: 62,
      bearing: -38,
      duration: store.prefersReducedMotion ? 0 : 850,
      essential: true,
    });
  }

  zoomIn(): void {
    this.map.zoomIn({ duration: 320 });
  }

  zoomOut(): void {
    this.map.zoomOut({ duration: 320 });
  }
}
