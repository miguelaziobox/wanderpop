import { LocalGeoProjection } from '@/geo/projections';
import type { WalkGraph, WalkNode, WalkEdge } from '@/schemas/citySchema';

export interface RouteWaypoint {
  lon: number;
  lat: number;
  cumDistM: number;
  nodeId: string;
}

export interface SampledPose {
  lon: number;
  lat: number;
  bearingDeg: number;
  progress: number;
  distanceM: number;
  totalLengthM: number;
  waypointIndex: number;
  totalWaypoints: number;
  atEnd: boolean;
}

export class PedestrianRouteGraph {
  readonly nodes: Map<string, WalkNode> = new Map();
  readonly adj: Map<string, Array<{ to: string; lengthM: number; edge: WalkEdge }>> =
    new Map();
  readonly guidedRouteNodeIds: string[];
  readonly entryNodeId: string;
  readonly heroArrivalNodeId: string;

  constructor(graph: WalkGraph) {
    for (const n of graph.nodes) {
      this.nodes.set(n.id, n);
      this.adj.set(n.id, []);
    }
    for (const e of graph.edges) {
      if (!this.nodes.has(e.from) || !this.nodes.has(e.to)) continue;
      this.adj.get(e.from)!.push({ to: e.to, lengthM: e.lengthM, edge: e });
      this.adj.get(e.to)!.push({ to: e.from, lengthM: e.lengthM, edge: e });
    }
    this.guidedRouteNodeIds = graph.guidedRouteNodeIds;
    this.entryNodeId = graph.entryNodeId;
    this.heroArrivalNodeId = graph.heroArrivalNodeId;
  }

  /**
   * Build ordered waypoints with cumulative distance from a list of node IDs.
   */
  buildWaypoints(nodeIds: string[]): RouteWaypoint[] {
    const waypoints: RouteWaypoint[] = [];
    let cum = 0;
    for (let i = 0; i < nodeIds.length; i++) {
      const n = this.nodes.get(nodeIds[i]);
      if (!n) continue;
      if (waypoints.length > 0) {
        const prev = waypoints[waypoints.length - 1];
        cum += LocalGeoProjection.haversineDistanceM(
          prev.lon,
          prev.lat,
          n.lon,
          n.lat
        );
      }
      waypoints.push({
        lon: n.lon,
        lat: n.lat,
        cumDistM: cum,
        nodeId: n.id,
      });
    }
    return waypoints;
  }

  getGuidedWaypoints(): RouteWaypoint[] {
    return this.buildWaypoints(this.guidedRouteNodeIds);
  }

  /**
   * Find the nearest walkable graph node to a clicked lon/lat.
   */
  findNearestNode(lon: number, lat: number, maxDistM = 120): WalkNode | null {
    let best: WalkNode | null = null;
    let bestDist = maxDistM;
    for (const n of this.nodes.values()) {
      const d = LocalGeoProjection.haversineDistanceM(lon, lat, n.lon, n.lat);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return best;
  }

  /**
   * Shortest walkable path between two nodes via Dijkstra.
   */
  findPath(startId: string, goalId: string): RouteWaypoint[] | null {
    if (!this.nodes.has(startId) || !this.nodes.has(goalId)) return null;
    if (startId === goalId) return this.buildWaypoints([startId]);

    const dist = new Map<string, number>();
    const prev = new Map<string, string | null>();
    const visited = new Set<string>();
    dist.set(startId, 0);
    prev.set(startId, null);

    // Simple priority array (graph has ~300-800 nodes, fast < 1ms)
    const queue: Array<{ id: string; cost: number }> = [{ id: startId, cost: 0 }];

    while (queue.length > 0) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift()!;
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);
      if (cur.id === goalId) break;

      const neighbors = this.adj.get(cur.id) ?? [];
      for (const nb of neighbors) {
        if (visited.has(nb.to)) continue;
        const alt = cur.cost + nb.lengthM;
        if (alt < (dist.get(nb.to) ?? Infinity)) {
          dist.set(nb.to, alt);
          prev.set(nb.to, cur.id);
          queue.push({ id: nb.to, cost: alt });
        }
      }
    }

    if (!prev.has(goalId)) return null;

    const pathIds: string[] = [];
    let cur: string | null = goalId;
    while (cur !== null) {
      pathIds.push(cur);
      cur = prev.get(cur) ?? null;
    }
    pathIds.reverse();
    return this.buildWaypoints(pathIds);
  }

  /**
   * Sample interpolated lon/lat & bearing along waypoints at distanceM.
   */
  static sampleRoute(waypoints: RouteWaypoint[], distanceM: number): SampledPose {
    if (waypoints.length === 0) {
      return {
        lon: 0,
        lat: 0,
        bearingDeg: 0,
        progress: 0,
        distanceM: 0,
        totalLengthM: 0,
        waypointIndex: 0,
        totalWaypoints: 0,
        atEnd: true,
      };
    }
    if (waypoints.length === 1) {
      return {
        lon: waypoints[0].lon,
        lat: waypoints[0].lat,
        bearingDeg: 0,
        progress: 1,
        distanceM: 0,
        totalLengthM: 0,
        waypointIndex: 1,
        totalWaypoints: 1,
        atEnd: true,
      };
    }

    const totalLengthM = waypoints[waypoints.length - 1].cumDistM;
    const clamped = Math.max(0, Math.min(distanceM, totalLengthM));

    let segIdx = 0;
    for (let i = 0; i < waypoints.length - 1; i++) {
      if (clamped <= waypoints[i + 1].cumDistM) {
        segIdx = i;
        break;
      }
      segIdx = i;
    }

    const a = waypoints[segIdx];
    const b = waypoints[segIdx + 1];
    const segLen = Math.max(0.0001, b.cumDistM - a.cumDistM);
    const t = Math.max(0, Math.min(1, (clamped - a.cumDistM) / segLen));

    const lon = a.lon + (b.lon - a.lon) * t;
    const lat = a.lat + (b.lat - a.lat) * t;
    const bearingDeg = LocalGeoProjection.bearingDeg(a.lon, a.lat, b.lon, b.lat);

    return {
      lon,
      lat,
      bearingDeg,
      progress: totalLengthM > 0 ? clamped / totalLengthM : 1,
      distanceM: clamped,
      totalLengthM,
      waypointIndex: segIdx + 1,
      totalWaypoints: waypoints.length,
      atEnd: clamped >= totalLengthM - 0.05,
    };
  }
}
