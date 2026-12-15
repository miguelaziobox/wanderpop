import { describe, expect, it } from 'vitest';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { FoldScheduler } from '@/world/FoldScheduler';

describe('UnfoldStateStore & FoldScheduler persistence', () => {
  it('preserves open building state across chunk unload and reload', () => {
    const store = new UnfoldStateStore();
    const scheduler = new FoldScheduler(store, 4);

    let applied = 0;
    scheduler.registerActor({
      id: 'osm_way_101',
      x: 10,
      y: 20,
      applyProgress: (t) => {
        applied = t;
      },
    });

    // Advance until fully open
    for (let i = 0; i < 60; i++) {
      scheduler.update(0, 0, 0, 0.05, false, true);
    }
    expect(store.getFeatureStatus('osm_way_101')).toBe('open');
    expect(applied).toBe(1);

    // Simulate unloading far chunk from GPU
    scheduler.unregisterActor('osm_way_101');
    store.setChunkState('c_0_0', 'OPEN');
    store.markChunkUnloaded('c_0_0');
    expect(store.getChunkState('c_0_0')).toBe('UNLOADED_OPEN');

    // Simulate revisiting chunk -> newly mounted actor must appear immediately open (t = 1)
    let reloadedProgress = -1;
    scheduler.registerActor({
      id: 'osm_way_101',
      x: 10,
      y: 20,
      applyProgress: (t) => {
        reloadedProgress = t;
      },
    });
    expect(reloadedProgress).toBe(1);
    expect(store.getFeatureStatus('osm_way_101')).toBe('open');
  });

  it('caps simultaneous active fold animations', () => {
    const store = new UnfoldStateStore();
    const scheduler = new FoldScheduler(store, 5);

    for (let i = 0; i < 20; i++) {
      scheduler.registerActor({
        id: `b_${i}`,
        x: 0,
        y: 10 + i * 2,
        applyProgress: () => {},
      });
    }

    const res = scheduler.update(0, 0, 0, 0.016, false, true);
    expect(res.activeFolds).toBeLessThanOrEqual(5);
  });
});
