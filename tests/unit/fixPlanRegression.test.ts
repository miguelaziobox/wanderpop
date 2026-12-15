import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { WalkGraphSchema } from '@/schemas/citySchema';
import { PedestrianRouteGraph } from '@/geo/routeGraph';
import { RouteFollower } from '@/character/RouteFollower';
import { LocalGeoProjection } from '@/geo/projections';
import { FoldScheduler } from '@/world/FoldScheduler';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';

function loadGraph(): PedestrianRouteGraph {
  const raw = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), 'public/city-data/alcobaca/pedestrian_graph.json'),
      'utf-8'
    )
  );
  return new PedestrianRouteGraph(WalkGraphSchema.parse(raw));
}

describe('docs/FIX_PLAN.md regressions', () => {
  it('click-to-walk starts at the traveler position (no teleport)', () => {
    const graph = loadGraph();
    const follower = new RouteFollower(graph);
    // Stop mid-segment, away from any graph node.
    follower.step(13.7, true, 1);
    const before = follower.getPose();

    const target = graph.nodes.get(graph.heroArrivalNodeId)!;
    expect(follower.walkToLonLat(target.lon, target.lat)).toBe(true);

    const after = follower.getPose();
    const jumpM = LocalGeoProjection.haversineDistanceM(
      before.lon,
      before.lat,
      after.lon,
      after.lat
    );
    expect(jumpM).toBeLessThan(0.01);

    const wps = follower.getWaypoints();
    for (let i = 1; i < wps.length; i++) {
      expect(wps[i].cumDistM).toBeGreaterThan(wps[i - 1].cumDistM);
    }
  });

  it('prependStart merges a start point that sits on the first node', () => {
    const graph = loadGraph();
    const wps = graph.getGuidedWaypoints().slice(0, 3);
    const out = RouteFollower.prependStart(wps, wps[0].lon, wps[0].lat);
    expect(out.length).toBe(3);
    expect(out[0].cumDistM).toBe(0);
    expect(out[0].nodeId).toBe(wps[0].nodeId);
  });

  it('reports no queued folds below city-reveal zoom so the render loop can idle', () => {
    const scheduler = new FoldScheduler(new UnfoldStateStore(), 10);
    scheduler.registerActor({ id: 'a', x: 5, y: 5, applyProgress: () => undefined });
    expect(scheduler.triggerIntroReveal(0, 0, 0, 8)).toBe(1);

    const regional = scheduler.update(0, 0, 0, 0.016, false, false);
    expect(regional.queuedFolds).toBe(0);
    expect(regional.activeFolds).toBe(0);

    const city = scheduler.update(0, 0, 0, 0.016, false, true);
    expect(city.activeFolds).toBe(1);
  });

  it('skips no-op per-frame store writes so subscribers are not notified', () => {
    const st = useWanderPopStore.getState();
    st.setTravelerCoord({ lon: 1, lat: 2, bearingDeg: 3 });
    st.setRouteProgress(0.5);

    let notifications = 0;
    const unsub = useWanderPopStore.subscribe(() => notifications++);
    st.setTravelerCoord({ lon: 1, lat: 2, bearingDeg: 3 });
    st.setRouteProgress(0.5);
    expect(notifications).toBe(0);

    st.setRouteProgress(0.6);
    expect(notifications).toBe(1);
    unsub();
  });
});
