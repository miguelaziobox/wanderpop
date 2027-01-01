import { cullSurfaceTiles, surfaceTiles } from './terrainTiles';
import * as THREE from 'three';
import type { TerrainGrid } from '@/schemas/citySchema';
import { LocalGeoProjection } from '@/geo/projections';
import { SharedMaterialLibrary } from '@/materials/MaterialPalette';
import type { TerrainLodBand } from '@/geo/terrainLod';

/**
 * Runtime Layered-Paper Real Terrain Mesh & Progressive LOD System (Phase 10).
 *
 * - Consumes ONLY real georeferenced DGT elevation grids (`terrain_grid.json`) produced
 *   by `tools/geo/import_terrain.py` from official DGT EPSG:3763 DTM/DSM GeoTIFFs.
 * - NEVER invents fake terrain elevations when DGT data is absent.
 * - Uses the globally shared 512px packed RGBA imperfection mask (`terrain_paper` +
 *   `cardboard_edge` perimeter skirt) — zero heavy terrain textures!
 * - Provides bilinear `sampleElevationAtLocal(x, y)` so traveler, footprints,
 *   buildings, trees, and landmarks stay grounded on real slopes.
 */
export class LayeredPaperTerrain {
  readonly root = new THREE.Group();
  private grid: TerrainGrid | null = null;
  private minX = 0;
  private maxX = 0;
  private minY = 0;
  private maxY = 0;

  private coarseMesh: THREE.Mesh | null = null;
  private fineMesh: THREE.Group | null = null;
  private skirtMesh: THREE.Mesh | null = null;
  private terrainMat: THREE.MeshStandardMaterial;
  private disposableGeos: THREE.BufferGeometry[] = [];

  constructor(private materials: SharedMaterialLibrary) {
    this.root.name = 'LayeredPaperTerrainRoot';
    this.terrainMat = materials.getTerrainPaperMaterial();
    this.root.visible = false;
  }

  hasMeasuredTerrain(): boolean {
    return this.grid !== null;
  }

  getInnerBounds(insetM = 85): {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null {
    if (!this.grid) return null;
    return {
      minX: this.minX + insetM,
      maxX: this.maxX - insetM,
      minY: this.minY + insetM,
      maxY: this.maxY - insetM,
    };
  }

  /**
   * Build progressive coarse (LOD2) + full (LOD3/4/5) terrain meshes and cardboard edge skirt
   * from a validated DGT `TerrainGrid`.
   */
  loadGrid(grid: TerrainGrid, projection: LocalGeoProjection, tileSize=512): void {
    this.dispose();
    this.grid = grid;

    const [swLon, swLat, neLon, neLat] = grid.boundsWgs84;
    const sw = projection.lonLatToLocal(swLon, swLat, 0);
    const ne = projection.lonLatToLocal(neLon, neLat, 0);
    this.minX = Math.min(sw.x, ne.x);
    this.maxX = Math.max(sw.x, ne.x);
    this.minY = Math.min(sw.y, ne.y);
    this.maxY = Math.max(sw.y, ne.y);

    const fineGeo = this.buildGridGeometry(grid, 1);
    const coarseGeo = this.buildGridGeometry(grid, 2);
    const skirtGeo = this.buildPerimeterSkirt(grid, 3.5);

    const tiles=surfaceTiles(fineGeo,tileSize);
    this.disposableGeos.push(...tiles, coarseGeo, skirtGeo);

    this.fineMesh = new THREE.Group();
    for(const tile of tiles) this.fineMesh.add(new THREE.Mesh(tile,this.terrainMat));
    this.coarseMesh = new THREE.Mesh(coarseGeo, this.terrainMat);
    this.skirtMesh = new THREE.Mesh(
      skirtGeo,
      this.materials.getCardboardEdgeMaterial('cardboard_core')
    );

    this.fineMesh.children.forEach(o=>o.receiveShadow=true);
    this.fineMesh.visible = false;
    this.coarseMesh.visible = false;
    this.skirtMesh.visible = false; // Feathered edge blends seamlessly without hard wall seam
    this.root.add(this.fineMesh, this.coarseMesh, this.skirtMesh);
  }

  private buildGridGeometry(grid: TerrainGrid, stride: number): THREE.BufferGeometry {
    const { cols, rows, elevationsM } = grid;
    const sCols = Math.max(2, Math.floor((cols - 1) / stride) + 1);
    const sRows = Math.max(2, Math.floor((rows - 1) / stride) + 1);

    const positions = new Float32Array(sCols * sRows * 3);
    const uvs = new Float32Array(sCols * sRows * 2);
    const indices: number[] = [];

    for (let r = 0; r < sRows; r++) {
      const srcR = Math.min(rows - 1, r * stride);
      const vFrac = srcR / (rows - 1);
      const y = this.minY + vFrac * (this.maxY - this.minY);

      for (let c = 0; c < sCols; c++) {
        const srcC = Math.min(cols - 1, c * stride);
        const uFrac = srcC / (cols - 1);
        const x = this.minX + uFrac * (this.maxX - this.minX);
        const z = elevationsM[srcR * cols + srcC] ?? 0;

        const idx = r * sCols + c;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        uvs[idx * 2] = uFrac;
        uvs[idx * 2 + 1] = vFrac;
      }
    }

    for (let r = 0; r < sRows - 1; r++) {
      for (let c = 0; c < sCols - 1; c++) {
        const a = r * sCols + c;
        const b = a + 1;
        const d = (r + 1) * sCols + c;
        const e = d + 1;
        indices.push(a, b, e, a, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildPerimeterSkirt(grid: TerrainGrid, depthM: number): THREE.BufferGeometry {
    const { cols, rows, elevationsM } = grid;
    const verts: number[] = [];

    const pushWall = (
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number
    ) => {
      const b1 = z1 - depthM;
      const b2 = z2 - depthM;
      verts.push(x1, y1, z1, x2, y2, z2, x2, y2, b2);
      verts.push(x1, y1, z1, x2, y2, b2, x1, y1, b1);
    };

    const pt = (c: number, r: number): [number, number, number] => {
      const x = this.minX + (c / (cols - 1)) * (this.maxX - this.minX);
      const y = this.minY + (r / (rows - 1)) * (this.maxY - this.minY);
      const z = elevationsM[r * cols + c] ?? 0;
      return [x, y, z];
    };

    for (let c = 0; c < cols - 1; c++) {
      const [x1, y1, z1] = pt(c, 0);
      const [x2, y2, z2] = pt(c + 1, 0);
      pushWall(x1, y1, z1, x2, y2, z2);
      const [tx1, ty1, tz1] = pt(c + 1, rows - 1);
      const [tx2, ty2, tz2] = pt(c, rows - 1);
      pushWall(tx1, ty1, tz1, tx2, ty2, tz2);
    }
    for (let r = 0; r < rows - 1; r++) {
      const [x1, y1, z1] = pt(0, r + 1);
      const [x2, y2, z2] = pt(0, r);
      pushWall(x1, y1, z1, x2, y2, z2);
      const [rx1, ry1, rz1] = pt(cols - 1, r);
      const [rx2, ry2, rz2] = pt(cols - 1, r + 1);
      pushWall(rx1, ry1, rz1, rx2, ry2, rz2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Bilinearly sample real DGT elevation in local meters at (x, y).
   * Returns 0.0 when no DGT terrain grid is loaded or outside grid bounds.
   */
  sampleElevationAtLocal(x: number, y: number, triangulated=false): number {
    if (!this.grid) return 0;
    const { cols, rows, elevationsM } = this.grid;
    const spanX = this.maxX - this.minX;
    const spanY = this.maxY - this.minY;
    if (spanX <= 0 || spanY <= 0) return 0;

    const rawU = (x - this.minX) / spanX;
    const rawV = (y - this.minY) / spanY;
    if (rawU < -1e-4 || rawU > 1 + 1e-4 || rawV < -1e-4 || rawV > 1 + 1e-4) {
      return 0;
    }
    const u = Math.max(0, Math.min(1, rawU));
    const v = Math.max(0, Math.min(1, rawV));

    const fx = u * (cols - 1);
    const fy = v * (rows - 1);
    const c0 = Math.min(cols - 2, Math.floor(fx));
    const r0 = Math.min(rows - 2, Math.floor(fy));
    const tx = fx - c0;
    const ty = fy - r0;

    const z00 = elevationsM[r0 * cols + c0] ?? 0;
    const z10 = elevationsM[r0 * cols + c0 + 1] ?? 0;
    const z01 = elevationsM[(r0 + 1) * cols + c0] ?? 0;
    const z11 = elevationsM[(r0 + 1) * cols + c0 + 1] ?? 0;

    if(triangulated)return tx>ty?z00*(1-tx)+z10*(tx-ty)+z11*ty:z00*(1-ty)+z01*(ty-tx)+z11*tx;
    const z0 = z00 + (z10 - z00) * tx;
    const z1 = z01 + (z11 - z01) * tx;
    return z0 + (z1 - z0) * ty;
  }

  /**
   * Update progressive LOD visibility & smooth opacity crossfade without popping.
   */
  updateLod(zoom: number, lodBand: TerrainLodBand, enabled = true): void {
    if (!enabled || !this.grid || !this.coarseMesh || !this.fineMesh) {
      this.root.visible = false;
      return;
    }

    const fade = Math.max(0, Math.min(1, (zoom - 13.8) / 1.4));
    this.root.visible = fade > 0.02;
    this.terrainMat.opacity = fade * 0.995;

    const useFine = (zoom>=14.4 && this.grid?.cityId==="alcobaca") ||
      lodBand === 'LOD3_WALKABLE_CITY' ||
      lodBand === 'LOD4_CLOSE_DETAILS' ||
      lodBand === 'LOD5_LANDMARK_FOCUS';
    this.fineMesh.visible = useFine;
    this.coarseMesh.visible = !useFine;
  }

  cullTiles(view: THREE.Frustum): void {
    if(this.fineMesh?.visible)cullSurfaceTiles(this.fineMesh,view);
  }

  dispose(): void {
    if (this.fineMesh) this.root.remove(this.fineMesh);
    if (this.coarseMesh) this.root.remove(this.coarseMesh);
    if (this.skirtMesh) this.root.remove(this.skirtMesh);
    for (const g of this.disposableGeos) g.dispose();
    this.disposableGeos = [];
    this.fineMesh = null;
    this.coarseMesh = null;
    this.skirtMesh = null;
    this.grid = null;
    this.root.visible = false;
  }
}
