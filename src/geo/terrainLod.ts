export type TerrainLodBand =
  | 'LOD0_REGIONAL'
  | 'LOD1_APPROACH'
  | 'LOD2_RAISED_TOWN'
  | 'LOD3_WALKABLE_CITY'
  | 'LOD4_CLOSE_DETAILS'
  | 'LOD5_LANDMARK_FOCUS';

export interface TerrainLodInfo {
  band: TerrainLodBand;
  label: string;
  elevationStatus: 'measured_dgt' | 'absent_flat_datum';
  elevationNote: string;
}

const BAND_LABELS: Record<TerrainLodBand, string> = {
  LOD0_REGIONAL: 'LOD 0 · Regional Map',
  LOD1_APPROACH: 'LOD 1 · Municipal Approach',
  LOD2_RAISED_TOWN: 'LOD 2 · Raised Town',
  LOD3_WALKABLE_CITY: 'LOD 3 · Walkable City',
  LOD4_CLOSE_DETAILS: 'LOD 4 · Close Details',
  LOD5_LANDMARK_FOCUS: 'LOD 5 · Landmark Focus',
};

/**
 * Progressive 6-stage Terrain & Map LOD coordinator with zoom hysteresis (±0.18 zoom)
 * to prevent flicker/popping during rapid zoom in/out transitions.
 */
export class TerrainLodCoordinator {
  private currentBand: TerrainLodBand = 'LOD0_REGIONAL';
  private hasMeasuredDgtTerrain = false;
  private hysteresis = 0.18;

  setHasMeasuredDgtTerrain(measured: boolean): void {
    this.hasMeasuredDgtTerrain = measured;
  }

  getBand(): TerrainLodBand {
    return this.currentBand;
  }

  update(zoom: number, isLandmarkFocus: boolean): TerrainLodInfo {
    if (isLandmarkFocus) {
      this.currentBand = 'LOD5_LANDMARK_FOCUS';
    } else {
      const h = this.hysteresis;
      const cur = this.currentBand;

      if (zoom < 12.2 - (cur === 'LOD0_REGIONAL' ? -h : h)) {
        this.currentBand = 'LOD0_REGIONAL';
      } else if (zoom < 14.0 - (cur === 'LOD1_APPROACH' ? -h : h)) {
        this.currentBand = 'LOD1_APPROACH';
      } else if (zoom < 15.6 - (cur === 'LOD2_RAISED_TOWN' ? -h : h)) {
        this.currentBand = 'LOD2_RAISED_TOWN';
      } else if (zoom < 17.6 - (cur === 'LOD3_WALKABLE_CITY' ? -h : h)) {
        this.currentBand = 'LOD3_WALKABLE_CITY';
      } else {
        this.currentBand = 'LOD4_CLOSE_DETAILS';
      }
    }

    return {
      band: this.currentBand,
      label: BAND_LABELS[this.currentBand],
      elevationStatus: this.hasMeasuredDgtTerrain
        ? 'measured_dgt'
        : 'absent_flat_datum',
      elevationNote: this.hasMeasuredDgtTerrain
        ? 'DGT core · Copernicus outer surface'
        : 'DGT rasters absent (flat datum 0.0m, no invented relief)',
    };
  }
}
