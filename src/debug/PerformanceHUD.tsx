import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import type { BuildingOverride, RoofType } from '@/schemas/citySchema';

interface PerformanceHUDProps {
  onApplyOverride: (buildingId: string, override: BuildingOverride | undefined) => void;
  onFocusLandmark?: (landmarkId: string) => void;
  onDemoStreet?: () => void;
  onInspectPrototype?: (stageProgress?: number) => void;
}

const ROOF_TYPES: RoofType[] = ['gable', 'hip', 'flat', 'shed', 'complex'];
const FACADE_COLORS = [
  'ivory_light',
  'ivory_warm',
  'sandstone_pale',
  'sandstone_warm',
  'ochre_soft',
  'cream_paper',
];
const ROOF_COLORS = [
  'terracotta_classic',
  'terracotta_warm',
  'terracotta_deep',
  'clay_muted',
];

/**
 * Developer-only ?debug=true HUD & per-building override editor.
 * Stores overrides by stable OSM feature ID and exports city-specific JSON.
 */
export const PerformanceHUD: React.FC<PerformanceHUDProps> = ({
  onApplyOverride,
  onFocusLandmark,
  onDemoStreet,
  onInspectPrototype,
}) => {
  const {
    debugMode,
    metrics,
    journeyState,
    selectedBuilding,
    setSelectedBuilding,
    overrides,
    updateBuildingOverride,
    clearBuildingOverride,
    showWalkGraphDebug,
    setShowWalkGraphDebug,
    showOsmFootprintsDebug,
    setShowOsmFootprintsDebug,
    sharedMasksEnabled,
    setSharedMasksEnabled,
    terrainEnabled,
    setTerrainEnabled,
    continuousBenchmark,
    setContinuousBenchmark,
    landmarks,
    cityId,
  } = useWanderPopStore(
    useShallow((s) => ({
      debugMode: s.debugMode,
      metrics: s.metrics,
      journeyState: s.journeyState,
      selectedBuilding: s.selectedBuilding,
      setSelectedBuilding: s.setSelectedBuilding,
      overrides: s.overrides,
      updateBuildingOverride: s.updateBuildingOverride,
      clearBuildingOverride: s.clearBuildingOverride,
      showWalkGraphDebug: s.showWalkGraphDebug,
      setShowWalkGraphDebug: s.setShowWalkGraphDebug,
      showOsmFootprintsDebug: s.showOsmFootprintsDebug,
      setShowOsmFootprintsDebug: s.setShowOsmFootprintsDebug,
      sharedMasksEnabled: s.sharedMasksEnabled,
      setSharedMasksEnabled: s.setSharedMasksEnabled,
      terrainEnabled: s.terrainEnabled,
      setTerrainEnabled: s.setTerrainEnabled,
      continuousBenchmark: s.continuousBenchmark,
      setContinuousBenchmark: s.setContinuousBenchmark,
      landmarks: s.landmarks,
      cityId: s.cityId,
    }))
  );

  if (!debugMode) return null;

  const currentOverride = selectedBuilding
    ? overrides[selectedBuilding.id] ?? {}
    : {};

  const handlePatch = (patch: BuildingOverride) => {
    if (!selectedBuilding) return;
    const merged = { ...currentOverride, ...patch };
    updateBuildingOverride(selectedBuilding.id, merged);
    onApplyOverride(selectedBuilding.id, merged);
  };

  const handleReset = () => {
    if (!selectedBuilding) return;
    clearBuildingOverride(selectedBuilding.id);
    onApplyOverride(selectedBuilding.id, undefined);
  };

  const handleExportJson = () => {
    const payload = {
      schemaVersion: '1.0.0',
      cityId,
      updatedAt: new Date().toISOString().slice(0, 10),
      overrides,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cityId}_overrides.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="wp-debug-hud" aria-label="Developer Debug HUD">
      <div className="wp-debug-header">
        <strong>DEV HUD · {cityId}</strong>
        <span className="wp-debug-badge">{journeyState}</span>
      </div>

      <div className="wp-debug-grid">
        <div>FPS: <strong>{metrics.fps}</strong> ({metrics.frameTimeMs}ms)</div>
        <div>CPU 3D: <strong>{metrics.renderCpuMs}ms</strong></div>
        <div>Draw calls: <strong>{metrics.drawCalls}</strong></div>
        <div>Triangles: <strong>{metrics.triangles.toLocaleString()}</strong></div>
        <div>
          Chunks: <strong>{metrics.loadedChunks}</strong> (baked {metrics.bakedChunks})
        </div>
        <div>
          Folds Q/A: <strong>{metrics.queuedFolds}/{metrics.activeFolds}</strong>
        </div>
        <div>
          Done/Skip: <strong>{metrics.openedBuildings}/{metrics.skippedFolds}</strong>
        </div>
        <div>
          {metrics.jsHeapMb !== null ? <>Heap: <strong>{metrics.jsHeapMb} MB</strong></> : 'Heap: n/a'}
        </div>
        <div style={{ gridColumn: '1 / -1', opacity: 0.9 }}>
          {metrics.terrainLodLabel} · Mats: {metrics.cachedMaterials} ({metrics.shaderClasses} progs, 0 normals)
        </div>
        <div style={{ gridColumn: '1 / -1', fontSize: '0.64rem', color: '#9fb3c0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={metrics.gpuRenderer}>
          GPU: {metrics.gpuRenderer}
        </div>
        <div style={{ gridColumn: '1 / -1', fontSize: '0.66rem', color: '#b7c6d0' }}>
          {metrics.terrainElevationNote}
        </div>
        <div
          style={{
            gridColumn: '1 / -1',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '4px',
            marginTop: '2px',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '2px 8px',
            fontSize: '0.68rem',
          }}
        >
          <div data-testid="hud-route-status">
            Route: <strong>{metrics.routeStatus}</strong>
          </div>
          <div>
            Paused: <strong>{metrics.routeStatus === 'PAUSED' ? 'Yes' : 'No'}</strong> · Done: <strong>{metrics.routeStatus === 'COMPLETED' ? 'Yes' : 'No'}</strong>
          </div>
          <div data-testid="hud-route-distance">
            Dist: <strong>{metrics.routeDistanceM.toFixed(1)}</strong> / {metrics.routeTotalLengthM.toFixed(1)} m
          </div>
          <div data-testid="hud-route-waypoint">
            WP: <strong>{metrics.currentWaypointIndex}</strong> / {metrics.totalWaypoints}
          </div>
          <div data-testid="hud-route-speed">
            Speed: <strong>{metrics.walkSpeedMps.toFixed(1)} m/s</strong>
          </div>
          <div data-testid="hud-camera-follow">
            Follow: <strong>{metrics.cameraFollowsTraveler ? 'ON' : 'OFF'}</strong>
          </div>
          <div
            style={{ gridColumn: '1 / -1', color: '#b7c6d0' }}
            data-testid="hud-last-transition"
          >
            Last: {metrics.lastWalkTransition}
          </div>
        </div>
      </div>

      <div className="wp-debug-actions">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label className="wp-debug-check">
            <input
              type="checkbox"
              checked={sharedMasksEnabled}
              onChange={(e) => setSharedMasksEnabled(e.target.checked)}
              data-testid="toggle-shared-masks"
            />
            512px RGBA masks
          </label>
          <label className="wp-debug-check">
            <input
              type="checkbox"
              checked={terrainEnabled}
              onChange={(e) => setTerrainEnabled(e.target.checked)}
              data-testid="toggle-terrain-mesh"
            />
            Terrain mesh
          </label>
          <label className="wp-debug-check">
            <input
              type="checkbox"
              checked={continuousBenchmark}
              onChange={(e) => setContinuousBenchmark(e.target.checked)}
              data-testid="toggle-continuous-bench"
            />
            Continuous FPS
          </label>
          <label className="wp-debug-check">
            <input
              type="checkbox"
              checked={showWalkGraphDebug}
              onChange={(e) => setShowWalkGraphDebug(e.target.checked)}
            />
            Pedestrian graph
          </label>
          <label className="wp-debug-check">
            <input
              type="checkbox"
              checked={showOsmFootprintsDebug}
              onChange={(e) => setShowOsmFootprintsDebug(e.target.checked)}
              data-testid="toggle-osm-footprints"
            />
            OSM footprints overlay
          </label>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <button
            type="button"
            className="wp-debug-btn"
            onClick={handleExportJson}
          >
            Export ({Object.keys(overrides).length})
          </button>
          {onDemoStreet && (
            <button
              type="button"
              className="wp-debug-btn"
              onClick={onDemoStreet}
              data-testid="debug-demo-street"
            >
              Demo Street (1×)
            </button>
          )}
          {onInspectPrototype && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <button
                type="button"
                className="wp-debug-btn"
                onClick={() => onInspectPrototype(undefined)}
                data-testid="debug-artisan-house"
              >
                Artisan House (Unfold)
              </button>
              <div style={{ display: 'flex', gap: '3px' }}>
                <button
                  type="button"
                  className="wp-debug-btn"
                  style={{ flex: 1, padding: '2px 4px', fontSize: '10px' }}
                  onClick={() => onInspectPrototype(0.35)}
                  data-testid="debug-artisan-35"
                >
                  35%
                </button>
                <button
                  type="button"
                  className="wp-debug-btn"
                  style={{ flex: 1, padding: '2px 4px', fontSize: '10px' }}
                  onClick={() => onInspectPrototype(0.65)}
                  data-testid="debug-artisan-65"
                >
                  65%
                </button>
                <button
                  type="button"
                  className="wp-debug-btn"
                  style={{ flex: 1, padding: '2px 4px', fontSize: '10px' }}
                  onClick={() => onInspectPrototype(1.0)}
                  data-testid="debug-artisan-100"
                >
                  100%
                </button>
              </div>
            </div>
          )}
          {onFocusLandmark &&
            landmarks
              .filter((l) => l.slot === 'town_hall')
              .map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  className="wp-debug-btn"
                  onClick={() => onFocusLandmark(lm.id)}
                  data-testid="debug-focus-townhall"
                >
                  Inspect Town Hall
                </button>
              ))}
        </div>
      </div>

      <div className="wp-debug-divider" />

      {selectedBuilding ? (
        <div className="wp-debug-editor">
          <div className="wp-debug-header">
            <span>
              <strong>{selectedBuilding.id}</strong> ({selectedBuilding.heightSource})
            </span>
            <button
              type="button"
              className="wp-debug-btn"
              onClick={() => setSelectedBuilding(null)}
            >
              ×
            </button>
          </div>

          <label className="wp-debug-field">
            Floors: {currentOverride.floors ?? selectedBuilding.floors}
            <input
              type="range"
              min={1}
              max={7}
              value={currentOverride.floors ?? selectedBuilding.floors}
              onChange={(e) => {
                const fl = Number(e.target.value);
                handlePatch({ floors: fl, heightM: Number((fl * 3.1 + 0.5).toFixed(1)) });
              }}
            />
          </label>

          <label className="wp-debug-field">
            Height (m): {currentOverride.heightM ?? selectedBuilding.heightM}
            <input
              type="range"
              min={3}
              max={24}
              step={0.5}
              value={currentOverride.heightM ?? selectedBuilding.heightM}
              onChange={(e) => handlePatch({ heightM: Number(e.target.value) })}
            />
          </label>

          <label className="wp-debug-field">
            Roof:
            <select
              value={currentOverride.roofType ?? selectedBuilding.roofType}
              onChange={(e) => handlePatch({ roofType: e.target.value as RoofType })}
            >
              {ROOF_TYPES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label className="wp-debug-field">
            Facade:
            <select
              value={currentOverride.facadeColor ?? selectedBuilding.facadeColor}
              onChange={(e) => handlePatch({ facadeColor: e.target.value })}
            >
              {FACADE_COLORS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <label className="wp-debug-field">
            Roof hue:
            <select
              value={currentOverride.roofColor ?? selectedBuilding.roofColor}
              onChange={(e) => handlePatch({ roofColor: e.target.value })}
            >
              {ROOF_COLORS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <button type="button" className="wp-debug-btn" onClick={handleReset}>
            Reset building override
          </button>
        </div>
      ) : (
        <div className="wp-debug-hint">
          Alt+Click any 3D building to inspect & override its attributes by OSM ID.
        </div>
      )}
    </aside>
  );
};
