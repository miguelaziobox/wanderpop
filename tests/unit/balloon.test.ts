import {readFileSync} from 'node:fs';
import {Box3,BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,Raycaster,Texture,TextureLoader,Vector3} from 'three';
import {expect,it,vi} from 'vitest';
import {Balloon} from '@/world/Balloon';
import {DriveGestures} from '@/components/driveGestures';
import type {PointerEvent} from 'react';
import {Airspace,BalloonFlight,maxLift,square,type FlightKey} from '@/world/BalloonFlight';
import {fitOverview} from '@/world/StreetLots';
import {LocalGeoProjection} from '@/geo/projections';

const read=(name:string)=>JSON.parse(readFileSync('public/city-data/alcobaca/'+name+'.json','utf8'));
const projection=new LocalGeoProjection(read('manifest').mapOrigin);
const [west,south,east,north]=read('urban_grid').boundsWgs84;
const sw=projection.lonLatToLocal(west,south),ne=projection.lonLatToLocal(east,north);
const bounds={minX:sw.x,maxX:ne.x,minY:sw.y,maxY:ne.y};
const overview=read('overview');
fitOverview(overview);
const area=new Airspace(overview,()=>0,bounds);
const held=(...keys:FlightKey[])=>(key:FlightKey)=>keys.includes(key);

it('boards in the square, rises vertically and reaches the monastery without hitting a false edge',()=>{
  const flight=new BalloonFlight(area,.2);
  expect(flight.z).toBe(.2);
  for(let n=0;n<20;n++){
    flight.advance(.1,held('forward','lower'));
    expect([flight.x,flight.y]).toEqual([square.x,square.y]);
  }
  expect(flight.airborne).toBe(true);
  expect(flight.z).toBeGreaterThanOrEqual(37);
  for(let n=0;n<85;n++){
    flight.advance(.1,held('forward','lower'));
    expect(flight.edge).toBe(false);
    expect(flight.z).toBeCloseTo(area.floor(flight.x,flight.y)+Math.max(0,10-1.2*(n+1)));
  }
  expect(flight.x).toBeGreaterThan(-65);
});

it('limits manual climb and descent relative to moving rooftops, even after a long frame',()=>{
  const flight=new BalloonFlight(area,0,true);
  expect(flight.airborne).toBe(true);
  for(let n=0;n<120;n++)flight.advance(.1,held('rise'));
  expect(flight.lift).toBe(maxLift);
  expect(flight.z).toBeCloseTo(area.floor(square.x,square.y)+120);
  flight.advance(12,held('forward','right'));
  expect(flight.bearing).toBeGreaterThan(85);
  expect(Math.hypot(flight.x-square.x,flight.y-square.y)).toBeLessThan(1.4);
  for(let n=0;n<120;n++)flight.advance(.1,held('lower','left'));
  expect(flight.lift).toBe(0);
  expect(flight.z).toBeCloseTo(area.floor(flight.x,flight.y));
});

it('clears elevated ground and custom roof triangles in chunk coordinates without expanding the flight area',()=>{
  const zone=new Airspace({a:[[12,0,[[[10,12],[30,12],[30,31],[10,31]]]]]},()=>42,bounds);
  expect(zone.floor(20,25)).toBeGreaterThan(54);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute([0,0,72,15,0,73,0,15,78],3));
  geometry.setIndex([0,1,2]);
  zone.include(geometry,10,12);
  for(let x=10;x<=25;x++)for(let y=12;y<=37-x;y++)expect(zone.floor(x,y)).toBeGreaterThan(78);
  expect(zone.contains(15,17)).toBe(true);
  expect(zone.contains(0,1600)).toBe(true);
  expect(zone.contains(0,bounds.maxY+1)).toBe(false);
  geometry.dispose();
});

it('allows a continuous kilometre from the square across the eastern and southern gaps',()=>{
  for(const bearing of [90,135,180]){
    const f=new BalloonFlight(area,0,true);
    f.bearing=bearing;
    for(let n=0;n<350;n++)f.advance(.1,held('forward','boost'));
    expect(Math.hypot(f.x-square.x,f.y-square.y)).toBeGreaterThan(1000);
  }
});

it('allows every terrain corner even without any buildings',()=>{
  const zone=new Airspace({},()=>0,bounds);
  for(const x of [bounds.minX,bounds.maxX])for(const y of [bounds.minY,bounds.maxY]){
    expect(zone.contains(x,y)).toBe(true);
    expect(zone.contains(x+Math.sign(x)*.01,y)).toBe(false);
    expect(zone.contains(x,y+Math.sign(y)*.01)).toBe(false);
  }
});

it.each([
  [0,square.x,bounds.maxY],[90,bounds.maxX,square.y],
  [180,square.x,bounds.minY],[270,bounds.minX,square.y]
])('reaches the terrain edge at %d degrees at double speed and reverses', (bearing,x,y)=>{
  const flight=new BalloonFlight(area,0,true);
  flight.bearing=bearing;
  for(let n=0;n<800&&!flight.edge;n++)flight.advance(.12,held('forward','boost'));
  expect(flight.edge).toBe(true);
  expect(flight.x).toBeCloseTo(x);
  expect(flight.y).toBeCloseTo(y);
  expect(area.contains(flight.x,flight.y)).toBe(true);
  expect(flight.speed).toBe(0);
  for(let n=0;n<10;n++)flight.advance(.1,held('back'));
  expect(flight.edge).toBe(false);
  expect(Math.hypot(flight.x-x,flight.y-y)).toBeGreaterThan(5);
  expect(area.contains(flight.x,flight.y)).toBe(true);
});

it('supports a held or latched 2× speed and returns to cruise without changing course',()=>{
  const f=new BalloonFlight(area,0,true);
  const drive=(boost=false)=>{
    for(let i=0;i<20;i++)f.advance(.1,held('forward',...(boost?['boost' as const]:[])));
    return Math.round(f.speed*3.6);
  };
  expect(drive()).toBe(54);
  expect(drive(true)).toBe(108);
  expect(drive()).toBe(54);
  f.fast=true;
  expect(drive()).toBe(108);
  expect(f.bearing).toBe(85);
});

it('steers by dragging and switches immediately from forward to reverse on the new course',()=>{
  const f=new BalloonFlight(area,0,true);
  expect(f.steeringByView).toBe(true);
  f.adjustView(85*Math.PI/180);
  expect(f.cameraBearing).toBeCloseTo(0);
  expect(f.bearing).toBeCloseTo(0);
  for(let n=0;n<10;n++)f.advance(.1,held('forward'));
  expect(f.x).toBeCloseTo(square.x);
  expect(f.y).toBeGreaterThan(square.y+8);
  const y=f.y;
  f.advance(.016,held('back'));
  expect(f.y).toBeLessThan(y);
  expect(f.speed).toBeLessThan(0);
  expect(f.lift).toBe(10);
  f.advance(.016,held('forward'));
  expect(f.speed).toBeGreaterThan(0);
});

it('can orbit freely then adopt the view as the course without changing the camera',()=>{
  const f=new BalloonFlight(area,0,true);
  f.toggleSteering();
  f.adjustView(Math.PI/2,.8,-12);
  expect(f.bearing).toBe(85);
  const view=f.cameraBearing;
  f.toggleSteering();
  expect([f.bearing,f.cameraBearing,f.orbit,f.pitch,f.rangeFactor]).toEqual([view,view,0,55,.8]);
  f.adjustView(-Math.PI/2);
  expect(f.bearing).toBeCloseTo(85);
});

it('orbits, tilts, pinches and resets independently of steering in free view',()=>{
  const f=new BalloonFlight(area,0,true),g=new DriveGestures();
  f.toggleSteering();
  const target={setPointerCapture:()=>{},clientWidth:500,clientHeight:400};
  const pointer=(pointerId:number,clientX:number,clientY:number)=>
    ({pointerId,clientX,clientY,currentTarget:target,target} as unknown as PointerEvent);
  g.startView(pointer(1,10,50));g.moveView(pointer(1,210,150),f);
  expect(f.cameraBearing).toBeCloseTo(-95);
  expect(f.pitch).toBe(79);
  g.startView(pointer(2,240,150));g.moveView(pointer(2,380,150),f);
  expect(f.rangeFactor).toBe(.56);
  f.advance(.1,held('forward'));
  expect(f.x).toBeGreaterThan(square.x);
  expect(f.bearing).toBe(85);
  f.centerView();
  expect([f.cameraBearing,f.pitch,f.rangeFactor]).toEqual([85,67,1]);
});

it('uses a solid, pickable balloon and a separate passenger that boards on takeoff',()=>{
  const loader=vi.spyOn(TextureLoader.prototype,'load').mockImplementation(()=>new Texture());
  const mat=new MeshBasicMaterial();
  const balloon=new Balloon(mat,()=>{});
  try{
    balloon.update(0);
    const size=new Box3().setFromObject(balloon.mesh).getSize(new Vector3());
    expect(Math.min(size.x,size.y)).toBeGreaterThan(8);
    expect(size.z).toBeGreaterThan(13);
    const passenger=balloon.mesh.children.find(o=>'material' in o&&o.material===mat)!;
    expect(passenger.visible).toBe(false);
    for(const dir of [new Vector3(1,0,0),new Vector3(0,1,0)]){
      const start=new Vector3(square.x,square.y,9).addScaledVector(dir,-20);
      const ray=new Raycaster(start,dir);
      expect(balloon.hit(ray,30)).toBe(true);
      expect(balloon.hit(ray,5)).toBe(false);
    }
    const f=new BalloonFlight(area,0,true);
    f.toggleSteering();
    f.adjustView(Math.PI);
    balloon.update(0,f);
    expect(passenger.visible).toBe(true);
    expect(balloon.mesh.rotation.z).toBeCloseTo(-85*Math.PI/180);
    f.toggleSteering();
    balloon.update(0,f);
    expect(balloon.mesh.rotation.z).toBeCloseTo(95*Math.PI/180);
  }finally{balloon.dispose();mat.dispose();loader.mockRestore()}
});
