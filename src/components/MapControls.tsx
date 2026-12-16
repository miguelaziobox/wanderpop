import React from 'react';
import {CameraAxes} from './CameraAxes';
import { getLocaleStrings } from '@/app/config';
import { useShallow } from 'zustand/react/shallow';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';

interface MapControlsProps {
  onAdjustView: (bearing: number, pitch: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onExploreCity: () => void;
  onReturnRegional: () => void;
  onToggleWalk: () => void;
  onRecenter: () => void;
  onReplayUnfold: () => void;
}

export const MapControls: React.FC<MapControlsProps> = ({
  onAdjustView,
  onZoomIn,
  onZoomOut,
  onExploreCity,
  onReturnRegional,
  onToggleWalk,
  onRecenter,
  onReplayUnfold,
}) => {
  const {
    locale,
    journeyState,
    routeStatus,
    isWalking,
    walkSpeedMultiplier,
    setWalkSpeedMultiplier,
    manifest,
    cameraFollowsTraveler,
    loadingChunksCount,
  } = useWanderPopStore(
    useShallow((s) => ({
      locale: s.locale,
      journeyState: s.journeyState,
      routeStatus: s.routeStatus,
      isWalking: s.isWalking,
      walkSpeedMultiplier: s.walkSpeedMultiplier,
      setWalkSpeedMultiplier: s.setWalkSpeedMultiplier,
      manifest: s.manifest,
      cameraFollowsTraveler: s.cameraFollowsTraveler,
      loadingChunksCount: s.loadingChunksCount,
    }))
  );

  const cycleSpeed = () => {
    // Read live state: rapid double-clicks can fire before React re-renders.
    const cur = useWanderPopStore.getState().walkSpeedMultiplier;
    const next = cur === 1 ? 4 : cur === 4 ? 8 : 1;
    setWalkSpeedMultiplier(next);
  };

  const t = getLocaleStrings(locale);
  const isRegional = journeyState === 'REGIONAL_EXPLORE';
  const isCity =
    journeyState === 'CITY_WALK' ||
    journeyState === 'LANDMARK_FOCUS' ||
    journeyState === 'PAUSED';

  return (
    <>
      {/* Subtle bottom-center primary journey pill */}
      <div className="wp-journey-dock" role="region" aria-label={t.navigationRegion}>
        {isRegional && manifest && (
          <button
            type="button"
            className="wp-btn wp-btn-primary"
            onClick={onExploreCity}
            data-testid="explore-city-btn"
          >
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#f4cb85" strokeWidth="2"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M9 18H17A3 3 0 0 0 17 12H7A3 3 0 0 1 7 6H14"/></svg>
            {t.exploreCity(manifest.cityName)}
          </button>
        )}

        {isCity && (
          <div className="wp-city-bar">
            <button
              type="button"
              className="wp-btn wp-btn-paper"
              onClick={onToggleWalk}
              aria-pressed={routeStatus === 'WALKING' || isWalking}
              data-route-status={routeStatus}
              data-testid="toggle-walk-btn"
            >
              {routeStatus === 'WALKING'
                ? '❚❚ ' + t.pauseWalk
                : routeStatus === 'COMPLETED'
                  ? '↺ ' + t.replayWalk
                  : '▶ ' + (routeStatus === 'IDLE' ? t.startWalk : t.playWalk)}
            </button>

            <button
              type="button"
              className="wp-btn wp-btn-ghost"
              onClick={cycleSpeed}
              title={
                walkSpeedMultiplier === 1
                  ? t.speedNatural('1.4')
                  : t.speedFast((1.4 * walkSpeedMultiplier).toFixed(1))
              }
              data-testid="walk-speed-btn"
            >
              {walkSpeedMultiplier}×
            </button>

            {!cameraFollowsTraveler && (
              <button
                type="button"
                className="wp-btn wp-btn-paper wp-follow"
                title={t.recenter}
                aria-label={t.recenter}
                onClick={onRecenter}
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="7"/><path d="M12 1V7M12 17V23M1 12H7M17 12H23"/><circle cx="12" cy="12" r="1"/></svg><span>{t.recenter}</span>
              </button>
            )}

            <button
              type="button"
              className="wp-btn wp-btn-ghost"
              onClick={onReplayUnfold}
              aria-label={t.replayUnfold}
              title={t.replayUnfold}
            >
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10"/></svg>
            </button>

            <button
              type="button"
              className="wp-btn wp-btn-paper"
              title={t.returnRegional}
              aria-label={t.returnRegional}
              onClick={onReturnRegional}
              data-testid="return-regional-btn"
            >
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21"/></svg><span>{t.returnRegional}</span>
            </button>
          </div>
        )}

        {loadingChunksCount > 0 && (
          <div className="wp-loading-chip" role="status" aria-live="polite">
            {t.loadingChunk}
          </div>
        )}
      </div>

      <div className="wp-zoom-stack" role="group" aria-label={locale === 'en' ? 'Camera' : 'Câmara'}>
        <CameraAxes en={locale === 'en'} adjust={onAdjustView}/>
        <button
          type="button"
          className="wp-zoom-btn"
          onClick={onZoomIn}
          aria-label={t.zoomIn}
          title={t.zoomIn}
          data-testid="zoom-in-btn"
        >
          +
        </button>
        <button
          type="button"
          className="wp-zoom-btn"
          onClick={onZoomOut}
          aria-label={t.zoomOut}
          title={t.zoomOut}
          data-testid="zoom-out-btn"
        >
          −
        </button>
      </div>
    </>
  );
};
