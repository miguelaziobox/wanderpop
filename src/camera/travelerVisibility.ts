import type { JourneyState } from '@/camera/JourneyStateMachine';

export interface TravelerVisibilityState {
  showRegional2d: boolean;
  regionalOpacity: number;
  show3dTraveler: boolean;
  traveler3dScale: number;
}

/**
 * Guarantees a single traveler representation across regional-to-city exploration:
 * - In CITY_WALK, LANDMARK_FOCUS, or zoom >= 15.0: only the 3D traveler is visible.
 * - In REGIONAL_EXPLORE at zoom < 14.2: only the 2D SVG map pin is visible.
 * - During the intermediate approach (14.2 <= zoom < 15.0), crossfades cleanly.
 */
export function computeTravelerVisibility(
  zoom: number,
  journeyState: JourneyState
): TravelerVisibilityState {
  if (
    journeyState === 'CITY_WALK' ||
    journeyState === 'LANDMARK_FOCUS' ||
    zoom >= 15.0
  ) {
    return {
      showRegional2d: false,
      regionalOpacity: 0,
      show3dTraveler: true,
      traveler3dScale: Math.max(0.55, Math.min(1, (zoom - 14.4) / 1.2)),
    };
  }

  if (zoom < 14.2) {
    return {
      showRegional2d: true,
      regionalOpacity: 1,
      show3dTraveler: false,
      traveler3dScale: 0,
    };
  }

  const regionalOpacity = Math.max(0, Math.min(1, (15.0 - zoom) / 0.8));
  const show3dTraveler = zoom >= 14.8;
  return {
    showRegional2d: regionalOpacity > 0.02,
    regionalOpacity,
    show3dTraveler,
    traveler3dScale: show3dTraveler
      ? Math.max(0, Math.min(1, (zoom - 14.8) / 1.1))
      : 0,
  };
}
