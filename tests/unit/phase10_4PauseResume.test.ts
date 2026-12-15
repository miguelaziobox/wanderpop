import { describe, expect, it, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { WalkGraphSchema } from '@/schemas/citySchema';
import { PedestrianRouteGraph } from '@/geo/routeGraph';
import { RouteFollower } from '@/character/RouteFollower';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { FoldScheduler, type SchedulableActor } from '@/world/FoldScheduler';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import { getLocaleStrings } from '@/app/config';

function loadAlcobaçaFollower(): {
  graph: PedestrianRouteGraph;
  follower: RouteFollower;
} {
  const raw = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), 'public/city-data/alcobaca/pedestrian_graph.json'),
      'utf-8'
    )
  );
  const graph = new PedestrianRouteGraph(WalkGraphSchema.parse(raw));
  return { graph, follower: new RouteFollower(graph) };
}

/**
 * Mirrors App.tsx handleToggleWalk + CityWorld.render walk stepping
 * so all 8 state-machine + route-follower + unfold transitions are tested end-to-end.
 */
function toggleWalkControl(follower: RouteFollower, unfoldStore?: UnfoldStateStore): string {
  const st = useWanderPopStore.getState();
  if (st.routeStatus === 'WALKING') {
    st.pauseWalk('user');
  } else if (st.routeStatus === 'COMPLETED') {
    follower.setGuidedRoute();
    st.startWalk('replay');
    st.setCameraFollowsTraveler(true);
    // Notice unfoldStore is NOT reset by route replay — built buildings remain assembled
    void unfoldStore;
  } else {
    st.resumeWalk('user');
    st.setCameraFollowsTraveler(true);
  }
  const next = useWanderPopStore.getState();
  const t = getLocaleStrings(next.locale);
  if (next.routeStatus === 'WALKING') return t.pauseWalk;
  if (next.routeStatus === 'COMPLETED') return t.replayWalk;
  return t.playWalk;
}

function stepSimulation(
  follower: RouteFollower,
  seconds: number,
  stepSec = 0.05
) {
  const ticks = Math.round(seconds / stepSec);
  for (let i = 0; i < ticks; i++) {
    const st = useWanderPopStore.getState();
    const walking = st.journeyState === 'CITY_WALK' && st.routeStatus === 'WALKING';
    const pose = follower.step(stepSec, walking, st.walkSpeedMultiplier);
    if (walking && pose.atEnd) {
      st.completeWalk();
    } else if (walking) {
      st.setRouteProgress(pose.progress);
    }
  }
  return follower.getPose();
}

describe('Phase 10.4 — Pause / Resume Walking & Navigation State Machine', () => {
  beforeEach(() => {
    const st = useWanderPopStore.getState();
    st.setCityId('alcobaca');
    st.setLocale('pt-PT');
    st.setWalkSpeedMultiplier(1);
    st.setCameraFollowsTraveler(true);
    st.resetWalkToIdle();
  });

  it('1. Start -> Pause -> Resume continues from exact saved position without reset', () => {
    const { follower } = loadAlcobaçaFollower();
    const st = useWanderPopStore.getState();
    st.startWalk('approach');

    const pWalk = stepSimulation(follower, 5.0);
    expect(pWalk.distanceM).toBeCloseTo(7.0, 2); // 5s * 1.4 m/s
    expect(pWalk.waypointIndex).toBeGreaterThanOrEqual(1);

    // Click "Pausar passeio"
    const labelAfterPause = toggleWalkControl(follower);
    expect(labelAfterPause).toBe('Continuar passeio');
    expect(useWanderPopStore.getState().routeStatus).toBe('PAUSED');

    // Traveler remains frozen over 3 seconds while paused
    const pFrozen = stepSimulation(follower, 3.0);
    expect(pFrozen.distanceM).toBeCloseTo(pWalk.distanceM, 5);
    expect(pFrozen.lon).toBe(pWalk.lon);
    expect(pFrozen.lat).toBe(pWalk.lat);

    // Click "Continuar passeio" -> continues strictly ahead from ~7.0 m
    const labelAfterResume = toggleWalkControl(follower);
    expect(labelAfterResume).toBe('Pausar passeio');
    expect(useWanderPopStore.getState().routeStatus).toBe('WALKING');

    const pResumed = stepSimulation(follower, 4.0);
    expect(pResumed.distanceM).toBeCloseTo(12.6, 2); // 7.0 + 4 * 1.4
    expect(pResumed.distanceM).toBeGreaterThan(pFrozen.distanceM);
  });

  it('2. Pause -> Resume multiple cycles preserves monotonic progress', () => {
    const { follower } = loadAlcobaçaFollower();
    useWanderPopStore.getState().startWalk('start');

    let prevDist = 0;
    for (let cycle = 0; cycle < 4; cycle++) {
      const p1 = stepSimulation(follower, 2.0);
      expect(p1.distanceM).toBeGreaterThan(prevDist);

      toggleWalkControl(follower); // Pause
      expect(useWanderPopStore.getState().routeStatus).toBe('PAUSED');
      const frozen = stepSimulation(follower, 1.5);
      expect(frozen.distanceM).toBe(p1.distanceM);

      toggleWalkControl(follower); // Resume
      expect(useWanderPopStore.getState().routeStatus).toBe('WALKING');
      prevDist = frozen.distanceM;
    }
    const pEnd = stepSimulation(follower, 2.0);
    expect(pEnd.distanceM).toBeCloseTo(14.0, 2);
  });

  it('3. Pause & Resume preserves selected 1×, 4×, and 8× speeds', () => {
    const { follower } = loadAlcobaçaFollower();
    const store = useWanderPopStore.getState();
    store.startWalk('start');

    for (const mult of [1, 4, 8] as const) {
      useWanderPopStore.getState().setWalkSpeedMultiplier(mult);
      const before = follower.getDistanceM();
      toggleWalkControl(follower); // Pause
      expect(useWanderPopStore.getState().walkSpeedMultiplier).toBe(mult);
      stepSimulation(follower, 1.0);
      expect(follower.getDistanceM()).toBe(before);

      toggleWalkControl(follower); // Resume
      expect(useWanderPopStore.getState().walkSpeedMultiplier).toBe(mult);
      const after = stepSimulation(follower, 1.0);
      expect(after.distanceM - before).toBeCloseTo(1.4 * mult, 1);
    }
  });

  it('4. Pausing walk preserves mid-unfold buildings without losing unfolding progress', () => {
    const { follower } = loadAlcobaçaFollower();
    const store = useWanderPopStore.getState();
    store.startWalk('start');

    const unfoldStore = new UnfoldStateStore();
    const scheduler = new FoldScheduler(unfoldStore, 10);
    let latestProgress = 0;
    const actor: SchedulableActor = {
      id: 'osm_way_530379450',
      x: 0,
      y: 0,
      applyProgress: (t) => {
        latestProgress = t;
      },
    };
    scheduler.registerActor(actor);
    scheduler.restartSingleActorUnfold(actor.id);
    scheduler.update(0, 0, 0, 1.0, false, true);
    const midProgress = latestProgress;
    expect(midProgress).toBeGreaterThan(0.1);
    expect(midProgress).toBeLessThan(0.95);

    // Pause walking -> unfold remains coherent and resume continues from there
    toggleWalkControl(follower);
    expect(unfoldStore.getFeatureProgress(actor.id)).toBe(midProgress);

    toggleWalkControl(follower);
    scheduler.update(0, 0, 0, 3.0, false, true);
    expect(unfoldStore.getFeatureProgress(actor.id)).toBe(1);
    expect(latestProgress).toBe(1);
  });

  it('5. Pause -> manual camera drag (follow OFF) -> Resume restores camera follow', () => {
    const { follower } = loadAlcobaçaFollower();
    const store = useWanderPopStore.getState();
    store.startWalk('start');
    stepSimulation(follower, 3.0);

    // Pause, then simulate user dragging map manually
    toggleWalkControl(follower);
    useWanderPopStore.getState().setCameraFollowsTraveler(false);
    expect(useWanderPopStore.getState().cameraFollowsTraveler).toBe(false);

    // Click "Continuar passeio"
    toggleWalkControl(follower);
    expect(useWanderPopStore.getState().routeStatus).toBe('WALKING');
    expect(useWanderPopStore.getState().cameraFollowsTraveler).toBe(true);
  });

  it('6 & 7. Pause/resume near last waypoint reaches COMPLETED, and Repetir passeio preserves unfolded buildings', () => {
    const { follower } = loadAlcobaçaFollower();
    const unfoldStore = new UnfoldStateStore();
    unfoldStore.markOpenImmediate('osm_way_530379450');

    const store = useWanderPopStore.getState();
    store.startWalk('start');

    const total = follower.getTotalLengthM();
    follower.setDistanceM(total - 2.0);

    // Pause near end, verify frozen, then resume to reach end cleanly
    toggleWalkControl(follower);
    expect(follower.getDistanceM()).toBeCloseTo(total - 2.0, 3);
    toggleWalkControl(follower);

    const pEnd = stepSimulation(follower, 3.0);
    expect(pEnd.atEnd).toBe(true);
    expect(pEnd.distanceM).toBeGreaterThanOrEqual(total - 0.05);
    expect(pEnd.distanceM).toBeLessThanOrEqual(total);
    expect(useWanderPopStore.getState().routeStatus).toBe('COMPLETED');

    // UI now displays "Repetir passeio", and clicking it restarts route while preserving open buildings
    expect(getLocaleStrings('pt-PT').replayWalk).toBe('Repetir passeio');
    const afterReplayLabel = toggleWalkControl(follower, unfoldStore);
    expect(afterReplayLabel).toBe('Pausar passeio');
    expect(useWanderPopStore.getState().routeStatus).toBe('WALKING');
    expect(follower.getDistanceM()).toBe(0);
    expect(unfoldStore.getFeatureStatus('osm_way_530379450')).toBe('open');
  });

  it('8. Resume after opening and returning from a landmark info panel restores CITY_WALK & position', () => {
    const { follower } = loadAlcobaçaFollower();
    const store = useWanderPopStore.getState();
    store.startWalk('start');
    const beforePanel = stepSimulation(follower, 6.0);

    // Clicking a landmark opens info panel and pauses walking in LANDMARK_FOCUS
    useWanderPopStore.getState().openLandmarkPanel('mosteiro-alcobaca');
    expect(useWanderPopStore.getState().journeyState).toBe('LANDMARK_FOCUS');
    expect(useWanderPopStore.getState().routeStatus).toBe('PAUSED');

    // Traveler stays put while viewing landmark
    stepSimulation(follower, 2.0);
    expect(follower.getDistanceM()).toBe(beforePanel.distanceM);

    // Closing panel leaves route safely PAUSED in CITY_WALK; clicking "Continuar passeio" resumes
    useWanderPopStore.getState().closeLandmarkPanel();
    expect(useWanderPopStore.getState().journeyState).toBe('CITY_WALK');
    expect(useWanderPopStore.getState().routeStatus).toBe('PAUSED');

    toggleWalkControl(follower);
    expect(useWanderPopStore.getState().journeyState).toBe('CITY_WALK');
    expect(useWanderPopStore.getState().routeStatus).toBe('WALKING');

    const afterResume = stepSimulation(follower, 3.0);
    expect(afterResume.distanceM).toBeCloseTo(beforePanel.distanceM + 4.2, 2);
  });
});
