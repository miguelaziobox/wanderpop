import {afterEach,expect,it,vi} from 'vitest';
import {prepareMap} from '@/app/startup';

const config={
  cityId:'alcobaca',
  manifestUrl:'/city-data/alcobaca/manifest.json',
  vectorTileUrl:'https://tiles.openfreemap.org/planet',
};
afterEach(()=>vi.unstubAllGlobals());

it('starts the manifest and regional tile lookup together, before loading city detail',async()=>{
  const tiles=['https://example.test/{z}/{x}/{y}.pbf'];
  const request=vi.fn((url:string)=>Promise.resolve(Response.json(url===config.manifestUrl?{cityId:'alcobaca'}:{tiles})));
  vi.stubGlobal('fetch',request);
  const initial=prepareMap(config);
  expect(request.mock.calls.map(([url])=>url)).toEqual([config.manifestUrl,config.vectorTileUrl]);
  expect(await initial.manifest).toEqual({data:{cityId:'alcobaca'}});
  expect((await initial.style).sources.openmaptiles).toMatchObject({tiles});
  expect(request).toHaveBeenCalledTimes(2);
});

it('keeps the bundled Alcobaça map when the regional service is unavailable',async()=>{
  vi.stubGlobal('location',{origin:'http://localhost'});
  vi.stubGlobal('fetch',async(url:string)=>url===config.manifestUrl?Response.json({}):new Response(null,{status:503}));
  const style=await prepareMap(config).style;
  expect(style.sources.openmaptiles).toMatchObject({tiles:['http://localhost/city-data/alcobaca/region/10-{x}-{y}.pbf']});
  expect(style.sources.national).toBeDefined();
  expect(style.sources.relief11).toBeDefined();
});

it('isolates other cities and surfaces early manifest failures for retry',async()=>{
  const request=vi.fn(async()=>new Response(null,{status:404}));
  vi.stubGlobal('fetch',request);
  const startup=prepareMap({...config,cityId:'obidos',manifestUrl:'/city-data/obidos/manifest.json'});
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith('/city-data/obidos/manifest.json');
  expect((await startup.style).sources.relief11).toBeUndefined();
  expect(await startup.manifest).toEqual({error:expect.objectContaining({message:expect.stringContaining('HTTP 404')})});
});
