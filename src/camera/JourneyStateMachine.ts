import { create } from 'zustand';
import type { SupportedLocale } from '@/app/config';
import type {
  BuildingOverride,
  BuildingRecord,
  CityManifest,
  LandmarkRecord,
} from '@/schemas/citySchema';

export type JourneyState =
  | 'REGIONAL_EXPLORE'
  | 'REGIONAL_APPROACH'
  | 'CITY_TRANSITION'
  | 'CITY_WALK'
  | 'LANDMARK_FOCUS'
  | 'PAUSED'
  | 'LOADING_CHUNK'
  | 'ERROR_FALLBACK';

export type WalkMode = 'guided' | 'free';
export type WalkSpeedMultiplier = 1 | 4 | 8;
export type RouteStatus = 'IDLE' | 'WALKING' | 'PAUSED' | 'COMPLETED';

export interface PerformanceMetrics {
  fps: number;
  frameTimeMs: number;
  renderCpuMs: number;
  drawCalls: number;
  triangles: number;
  loadedChunks: number;
  bakedChunks: number;
  queuedFolds: number;
  activeFolds: number;
  skippedFolds: number;
  openedBuildings: number;
  totalBuildings: number;
  terrainLodLabel: string;
  terrainElevationNote: string;
  cachedMaterials: number;
  shaderClasses: number;
  jsHeapMb: number | null;
  gpuRenderer: string;
  routeStatus: RouteStatus;
  routeDistanceM: number;
  routeTotalLengthM: number;
  currentWaypointIndex: number;
  totalWaypoints: number;
  walkSpeedMps: number;
  cameraFollowsTraveler: boolean;
  lastWalkTransition: string;
}

export interface WanderPopStore {
  cityId: string;
  locale: SupportedLocale;
  debugMode: boolean;
  prefersReducedMotion: boolean;
  webglFailed: boolean;
  journeyState: JourneyState;
  walkMode: WalkMode;
  walkSpeedMultiplier: WalkSpeedMultiplier;
  routeStatus: RouteStatus;
  isWalking: boolean;
  lastWalkTransition: string;
  cameraFollowsTraveler: boolean;

  manifest: CityManifest | null;
  landmarks: LandmarkRecord[];
  visibleLandmarkIds: string[];
  activeLandmarkId: string | null;
  aboutOpen: boolean;

  travelerCoord: { lon: number; lat: number; bearingDeg: number } | null;
  routeProgress: number;
  loadingChunksCount: number;

  // Debug / override editor state
  selectedBuilding: BuildingRecord | null;
  overrides: Record<string, BuildingOverride>;
  showWalkGraphDebug: boolean;
  showOsmFootprintsDebug: boolean;
  sharedMasksEnabled: boolean;
  terrainEnabled: boolean;
  continuousBenchmark: boolean;
  metrics: PerformanceMetrics;

  // Actions
  setCityId: (cityId: string) => void;
  setLocale: (locale: SupportedLocale) => void;
  setDebugMode: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setWebglFailed: (failed: boolean) => void;
  setJourneyState: (state: JourneyState) => void;
  setWalkMode: (mode: WalkMode) => void;
  setWalkSpeedMultiplier: (mult: WalkSpeedMultiplier) => void;
  setIsWalking: (walking: boolean) => void;
  startWalk: (reason?: string) => void;
  pauseWalk: (reason?: string) => void;
  resumeWalk: (reason?: string) => void;
  completeWalk: () => void;
  resetWalkToIdle: () => void;
  setCameraFollowsTraveler: (follow: boolean) => void;
  setManifest: (manifest: CityManifest) => void;
  setLandmarks: (landmarks: LandmarkRecord[]) => void;
  setVisibleLandmarkIds: (ids: string[]) => void;
  openLandmarkPanel: (id: string) => void;
  closeLandmarkPanel: () => void;
  setAboutOpen: (open: boolean) => void;
  setTravelerCoord: (coord: { lon: number; lat: number; bearingDeg: number }) => void;
  setRouteProgress: (progress: number) => void;
  setLoadingChunksCount: (count: number) => void;
  setSelectedBuilding: (b: BuildingRecord | null) => void;
  setOverrides: (overrides: Record<string, BuildingOverride>) => void;
  updateBuildingOverride: (buildingId: string, patch: BuildingOverride) => void;
  clearBuildingOverride: (buildingId: string) => void;
  setShowWalkGraphDebug: (show: boolean) => void;
  setShowOsmFootprintsDebug: (show: boolean) => void;
  setSharedMasksEnabled: (enabled: boolean) => void;
  setTerrainEnabled: (enabled: boolean) => void;
  setContinuousBenchmark: (enabled: boolean) => void;
  updateMetrics: (metrics: Partial<PerformanceMetrics>) => void;
}

export const useWanderPopStore = create<WanderPopStore>((set) => ({
  cityId: 'alcobaca',
  locale: 'pt-PT',
  debugMode: false,
  prefersReducedMotion: false,
  webglFailed: false,
  journeyState: 'REGIONAL_EXPLORE',
  walkMode: 'guided',
  walkSpeedMultiplier: 1,
  routeStatus: 'IDLE',
  isWalking: false,
  lastWalkTransition: 'IDLE',
  cameraFollowsTraveler: true,

  manifest: null,
  landmarks: [],
  visibleLandmarkIds: [],
  activeLandmarkId: null,
  aboutOpen: false,

  travelerCoord: null,
  routeProgress: 0,
  loadingChunksCount: 0,

  selectedBuilding: null,
  overrides: {},
  showWalkGraphDebug: false,
  showOsmFootprintsDebug: false,
  sharedMasksEnabled: true,
  terrainEnabled: true,
  continuousBenchmark: false,
  metrics: {
    fps: 60,
    frameTimeMs: 16.6,
    renderCpuMs: 0,
    drawCalls: 0,
    triangles: 0,
    loadedChunks: 0,
    bakedChunks: 0,
    queuedFolds: 0,
    activeFolds: 0,
    skippedFolds: 0,
    openedBuildings: 0,
    totalBuildings: 0,
    terrainLodLabel: 'LOD 0 · Regional Map',
    terrainElevationNote: 'DGT rasters absent (flat datum 0.0m)',
    cachedMaterials: 0,
    shaderClasses: 0,
    jsHeapMb: null,
    gpuRenderer: 'Detecting WebGL…',
    routeStatus: 'IDLE',
    routeDistanceM: 0,
    routeTotalLengthM: 0,
    currentWaypointIndex: 0,
    totalWaypoints: 0,
    walkSpeedMps: 1.4,
    cameraFollowsTraveler: true,
    lastWalkTransition: 'IDLE',
  },

  setCityId: (cityId) =>
    set({
      cityId,
      journeyState: 'REGIONAL_EXPLORE',
      routeStatus: 'IDLE',
      isWalking: false,
      lastWalkTransition: 'IDLE (city switch)',
      activeLandmarkId: null,
      visibleLandmarkIds: [],
      selectedBuilding: null,
      routeProgress: 0,
    }),
  setLocale: (locale) => set({ locale }),
  setDebugMode: (debugMode) => set({ debugMode }),
  setReducedMotion: (prefersReducedMotion) => set({ prefersReducedMotion }),
  setWebglFailed: (webglFailed) =>
    set({
      webglFailed,
      journeyState: webglFailed ? 'ERROR_FALLBACK' : 'REGIONAL_EXPLORE',
    }),
  setJourneyState: (journeyState) => set({ journeyState }),
  setWalkMode: (walkMode) => set({ walkMode }),
  setWalkSpeedMultiplier: (walkSpeedMultiplier) => set({ walkSpeedMultiplier }),
  setIsWalking: (walking) =>
    set((s) => ({
      isWalking: walking,
      routeStatus: walking
        ? 'WALKING'
        : s.routeStatus === 'COMPLETED'
          ? 'COMPLETED'
          : 'PAUSED',
      lastWalkTransition: walking
        ? 'WALKING (toggle)'
        : s.routeStatus === 'COMPLETED'
          ? s.lastWalkTransition
          : 'PAUSED (toggle)',
    })),
  startWalk: (reason = 'start') =>
    set({
      journeyState: 'CITY_WALK',
      activeLandmarkId: null,
      routeStatus: 'WALKING',
      isWalking: true,
      lastWalkTransition: `WALKING (${reason})`,
    }),
  pauseWalk: (reason = 'user') =>
    set((s) => {
      if (s.routeStatus === 'COMPLETED') {
        return {
          isWalking: false,
          routeStatus: 'COMPLETED',
        };
      }
      return {
        routeStatus: 'PAUSED',
        isWalking: false,
        lastWalkTransition: `PAUSED (${reason})`,
      };
    }),
  resumeWalk: (reason = 'resume') =>
    set((s) => {
      if (s.routeStatus === 'COMPLETED') {
        return {
          journeyState: 'CITY_WALK',
          activeLandmarkId: null,
          isWalking: false,
          routeStatus: 'COMPLETED',
          lastWalkTransition: 'COMPLETED (requires replay)',
        };
      }
      return {
        journeyState: 'CITY_WALK',
        activeLandmarkId: null,
        routeStatus: 'WALKING',
        isWalking: true,
        lastWalkTransition: `WALKING (${reason})`,
      };
    }),
  completeWalk: () =>
    set({
      routeStatus: 'COMPLETED',
      isWalking: false,
      routeProgress: 1,
      lastWalkTransition: 'COMPLETED (arrived)',
    }),
  resetWalkToIdle: () =>
    set({
      routeStatus: 'IDLE',
      isWalking: false,
      routeProgress: 0,
      lastWalkTransition: 'IDLE (regional)',
    }),
  setCameraFollowsTraveler: (cameraFollowsTraveler) =>
    set({ cameraFollowsTraveler }),
  setManifest: (manifest) => set({ manifest }),
  setLandmarks: (landmarks) => set({ landmarks }),
  setVisibleLandmarkIds: (visibleLandmarkIds) => set({ visibleLandmarkIds }),
  openLandmarkPanel: (id) =>
    set((s) => ({
      activeLandmarkId: id,
      journeyState:
        s.journeyState === 'CITY_WALK' || s.journeyState === 'PAUSED'
          ? 'LANDMARK_FOCUS'
          : s.journeyState,
      routeStatus:
        s.routeStatus === 'COMPLETED'
          ? 'COMPLETED'
          : s.routeStatus === 'WALKING' || s.routeStatus === 'PAUSED'
            ? 'PAUSED'
            : s.routeStatus,
      isWalking: false,
      lastWalkTransition:
        s.routeStatus === 'COMPLETED' ? s.lastWalkTransition : 'PAUSED (landmark)',
    })),
  closeLandmarkPanel: () =>
    set((s) => ({
      activeLandmarkId: null,
      journeyState:
        s.journeyState === 'LANDMARK_FOCUS' ? 'CITY_WALK' : s.journeyState,
    })),
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  // Called every animation frame by CityWorld while walking: skip no-op writes so
  // subscribers are not notified when nothing changed.
  setTravelerCoord: (travelerCoord) =>
    set((s) =>
      s.travelerCoord &&
      s.travelerCoord.lon === travelerCoord.lon &&
      s.travelerCoord.lat === travelerCoord.lat &&
      s.travelerCoord.bearingDeg === travelerCoord.bearingDeg
        ? s
        : { travelerCoord }
    ),
  setRouteProgress: (routeProgress) =>
    set((s) => (s.routeProgress === routeProgress ? s : { routeProgress })),
  setLoadingChunksCount: (loadingChunksCount) => set({ loadingChunksCount }),
  setSelectedBuilding: (selectedBuilding) => set({ selectedBuilding }),
  setOverrides: (overrides) => set({ overrides }),
  updateBuildingOverride: (buildingId, patch) =>
    set((s) => ({
      overrides: {
        ...s.overrides,
        [buildingId]: { ...(s.overrides[buildingId] ?? {}), ...patch },
      },
    })),
  clearBuildingOverride: (buildingId) =>
    set((s) => {
      const next = { ...s.overrides };
      delete next[buildingId];
      return { overrides: next };
    }),
  setShowWalkGraphDebug: (showWalkGraphDebug) => set({ showWalkGraphDebug }),
  setShowOsmFootprintsDebug: (showOsmFootprintsDebug) =>
    set({ showOsmFootprintsDebug }),
  setSharedMasksEnabled: (sharedMasksEnabled) => set({ sharedMasksEnabled }),
  setTerrainEnabled: (terrainEnabled) => set({ terrainEnabled }),
  setContinuousBenchmark: (continuousBenchmark) => set({ continuousBenchmark }),
  updateMetrics: (metrics) =>
    set((s) => ({ metrics: { ...s.metrics, ...metrics } })),
}));
