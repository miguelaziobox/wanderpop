import { LocalGeoProjection } from '@/geo/projections';
import {
  PedestrianRouteGraph,
  type RouteWaypoint,
  type SampledPose,
} from '@/geo/routeGraph';

export class RouteFollower {
  private graph: PedestrianRouteGraph;
  private activeWaypoints: RouteWaypoint[] = [];
  private distanceM = 0;
  /** Natural human strolling pace (~1.4 m/s = 5 km/h); accelerated mode multiplies this. */
  private baseSpeedMps = 1.4;
  private currentNodeId: string;

  constructor(graph: PedestrianRouteGraph) {
    this.graph = graph;
    this.activeWaypoints = graph.getGuidedWaypoints();
    this.currentNodeId = graph.entryNodeId;
    this.distanceM = 0;
  }

  private navigate?:(path:RouteWaypoint[])=>RouteWaypoint[];

  setNavigation(navigate:(path:RouteWaypoint[])=>RouteWaypoint[]){
    this.navigate=navigate;
    const adjusted=navigate(this.activeWaypoints);
    if(adjusted.length>1){
      const ratio=this.getPose().progress;
      this.activeWaypoints=adjusted;
      this.setDistanceM(ratio*this.getTotalLengthM());
    }
  }

  getBaseSpeedMps(): number {
    return this.baseSpeedMps;
  }

  getDistanceM(): number {
    return this.distanceM;
  }

  getTotalLengthM(): number {
    if (this.activeWaypoints.length < 2) return 0;
    return this.activeWaypoints[this.activeWaypoints.length - 1].cumDistM;
  }

  setDistanceM(distM: number): void {
    const total = this.getTotalLengthM();
    this.distanceM = Math.max(0, Math.min(distM, total));
  }

  setGuidedRoute(): void {
    const path=this.graph.getGuidedWaypoints();
    const adjusted=this.navigate?.(path);
    this.activeWaypoints=adjusted?.length?adjusted:path;
    this.distanceM = 0;
    this.currentNodeId = this.graph.entryNodeId;
  }

  /**
   * Plan a valid walkable path from current traveler position to a clicked lon/lat.
   * Returns true if a valid pedestrian route was found.
   */
  walkToLonLat(lon: number, lat: number): boolean {
    const targetNode = this.graph.findNearestNode(lon, lat, 140);
    if (!targetNode) return false;

    const currentPose = this.getPose();
    const startNode =
      this.graph.findNearestNode(currentPose.lon, currentPose.lat, 120) ??
      this.graph.nodes.get(this.currentNodeId);
    if (!startNode) return false;

    const path = this.graph.findPath(startNode.id, targetNode.id);
    if (!path || path.length < 1) return false;

    // Start from the traveler's exact interpolated position (not the snapped graph
    // node) so a click-to-walk never teleports the figure.
    const withStart = RouteFollower.prependStart(path, currentPose.lon, currentPose.lat);
    if (withStart.length < 2) return false;

    const route=this.navigate?this.navigate(withStart):withStart;
    if(route.length<2)return false;
    this.activeWaypoints = route;
    this.distanceM = 0;
    this.currentNodeId = startNode.id;
    return true;
  }

  /** Prefix `path` with a start point and rebuild cumulative distances. */
  static prependStart(path: RouteWaypoint[], lon: number, lat: number): RouteWaypoint[] {
    const out: RouteWaypoint[] = [{ lon, lat, cumDistM: 0, nodeId: '__start__' }];
    for (const wp of path) {
      const prev = out[out.length - 1];
      const d = LocalGeoProjection.haversineDistanceM(prev.lon, prev.lat, wp.lon, wp.lat);
      if (d < 0.05) {
        // Already on this node: merge instead of adding a zero-length segment.
        if (out.length === 1) out[0] = { ...wp, cumDistM: 0 };
        continue;
      }
      out.push({ ...wp, cumDistM: prev.cumDistM + d });
    }
    return out;
  }

  step(dtSec: number, isWalking: boolean, speedMultiplier = 1): SampledPose {
    if (isWalking && this.activeWaypoints.length > 1) {
      const total = this.getTotalLengthM();
      this.distanceM = Math.min(
        total,
        this.distanceM + this.baseSpeedMps * speedMultiplier * dtSec
      );
    }
    // currentNodeId is only a fallback for walkToLonLat (which resolves the nearest
    // node itself), so no per-frame O(N) nearest-node scan is needed here.
    return this.getPose();
  }

  private standingBearing=0;

  // A free walk ends at its exact position. A later map click can plan a
  // new route from here, while Replay still restores the original itinerary.
  standAt(lon:number,lat:number,bearing:number){
    this.activeWaypoints=[{lon,lat,nodeId:'__start__',cumDistM:0}];
    this.distanceM=0;
    this.standingBearing=bearing;
  }

  getPose(): SampledPose {
    if(this.activeWaypoints.length===1)
      return {...PedestrianRouteGraph.sampleRoute(this.activeWaypoints,0),bearingDeg:this.standingBearing};
    return PedestrianRouteGraph.sampleRoute(this.activeWaypoints, this.distanceM);
  }

  getWaypoints(): RouteWaypoint[] {
    return this.activeWaypoints;
  }
}
