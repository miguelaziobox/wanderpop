import { describe, expect, it, vi } from 'vitest';
import {ChunkManager} from '@/world/ChunkManager';
import {LocalGeoProjection} from '@/geo/projections';
import type {SharedMaterialLibrary} from '@/materials/MaterialPalette';
import {ChunkIndexSchema} from '@/schemas/citySchema';
import {readFileSync} from 'node:fs';
import { UnfoldStateStore } from '@/world/UnfoldStateStore';
import { FoldScheduler } from '@/world/FoldScheduler';

it('prioritises the nearest four tiles on touch screens while requests are outstanding',()=>{
  const index=ChunkIndexSchema.parse(JSON.parse(readFileSync('public/city-data/alcobaca/chunk_index.json','utf8')));
  const origin={lon:-8.98,lat:39.54822};
  const distance=(p:number[])=>LocalGeoProjection.haversineDistanceM(origin.lon,origin.lat,p[0],p[1]);
  const nearest=[...index.chunks].sort((a,b)=>distance(a.center)-distance(b.center)).slice(0,4);
  const materials={} as SharedMaterialLibrary;
  const chunks=new ChunkManager(index,new LocalGeoProjection(origin),materials,
    new FoldScheduler(new UnfoldStateStore(),4),{},undefined,undefined,'simple',true);
  const fetchTile=vi.fn((_url:string)=>new Promise<Response>(()=>{}));
  vi.stubGlobal('fetch',fetchTile);
  const scan=vi.spyOn(LocalGeoProjection,'haversineDistanceM');
  try{
    chunks.updateStreaming(origin.lon,origin.lat);
    chunks.updateStreaming(origin.lon,origin.lat);
    expect(scan).toHaveBeenCalledTimes(index.chunks.length);
    chunks.updateStreaming(origin.lon+.0001,origin.lat);
    expect(scan).toHaveBeenCalledTimes(2*index.chunks.length);
    expect(fetchTile.mock.calls.map(([url])=>url)).toEqual(nearest.map(c=>c.url));
  }finally{
    scan.mockRestore();
    vi.unstubAllGlobals();
    chunks.disposeAll();
  }
});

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
