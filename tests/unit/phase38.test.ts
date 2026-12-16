import {PadInputs} from '@/components/padInputs';
import {it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync,readdirSync} from 'node:fs';
import {CultureScene} from '@/components/CultureScene';
import Sports from '@/components/Sports';
import {Match} from '@/components/match';
import {placeForBuilding,placeByKey} from '@/world/Places';
import {cultureSites,cultureModel} from '@/world/Culture';
import {fitStreetLot} from '@/world/StreetLots';
import {LocalGeoProjection} from '@/geo/projections';
import {PaperSky} from '@/world/PaperSky';
import type {BuildingRecord} from '@/schemas/citySchema';
import {density} from '@/app/display';

it('builds the cultural sites from their ten corrected footprints and keeps the abbey separately clickable',()=>{
  const base='public/city-data/alcobaca/';
  const read=(name:string)=>JSON.parse(readFileSync(base+name,'utf8'));
  const proj=new LocalGeoProjection(read('manifest.json').mapOrigin);
  const roofs=read('roof_planes.json');
  const records:BuildingRecord[]=readdirSync(base+'chunks').filter(f=>f.endsWith('.json')).flatMap(f=>read('chunks/'+f).buildings);
  expect(placeByKey('wine')!.ids.length).toBe(8);
  expect(placeForBuilding('osm_way_1120306742')?.key).toBe('abbey');
  expect(Object.keys(cultureSites)).toHaveLength(10);
  for(const [id,site] of Object.entries(cultureSites)){
    expect(placeForBuilding(id)?.key).toBe(site.culture);
    const b=fitStreetLot(records.find(b=>b.id===id)!,proj);
    const rings=b.footprint.map(ring=>ring.map(([lon,lat]):[number,number]=>{
      const p=proj.lonLatToLocal(lon,lat,0);
      return [p.x,p.y];
    }));
    const r=rings[0];
    if(r[0][0]===r.at(-1)![0]&&r[0][1]===r.at(-1)![1])r.pop();
    if(site.front>=0){
      const [x,y]=r[site.front],[u,v]=r[(site.front+1)%r.length];
      expect(Math.hypot(u-x,v-y)).toBeGreaterThan(20);
    }
    const colors=new Set<string>(),points:number[]=[];
    cultureModel(site,rings,-.16,site.height,()=>0,(ps,col)=>{colors.add(col);points.push(...ps.flat())},roofs[id]);
    expect(points.every(Number.isFinite)).toBe(true);
    for(const c of [site.wall,site.roof,'#48606a'])expect(colors.has(c),id).toBe(true);
    if(site.front>=0)expect(colors.has('#343d3a')).toBe(true);
  }
});
it('renders nine individual paper spreads with foreground and scenery',()=>{
  const pages=new Set<string>();
  for(const site of ['arts','hotel','wine'])for(const page of [0,1,2]){
    const html=renderToStaticMarkup(createElement(CultureScene,{site,page}));
    expect(html.match(/<svg /g)).toHaveLength(3);
    expect(html).not.toContain('NaN');
    pages.add(html.split('story-middle')[1].split('</svg>')[0]);
  }
  expect(pages.size).toBe(9);
});
it('offers two difficulty choices and a named opponent in both languages',()=>{
  for(const sport of ['football','tennis'] as const)for(const en of [true,false]){
    const html=renderToStaticMarkup(createElement(Sports,{sport,en,muted:true,exit:()=>{}}));
    expect(html).toContain(en?'Easy':'Fácil');
    expect(html).toContain(en?'Challenge':'Desafio');
    expect(html).toContain(sport==='tennis'?'Rita':'Diogo');
    expect(html).not.toContain('CPU');
  }
});
it('assists a first-time player and requires movement against the harder opponents',()=>{
  for(const sport of ['football','tennis'] as const){
    const first=new Match(sport,()=>{},'easy'),hard=new Match(sport,()=>{},'challenge');
    for(const m of [first,hard])for(let i=0;i<60*50&&!m.scores.some(Boolean);i++)m.advance(1/60,{x:0,y:0,hit:true});
    expect(first.scores).toEqual([1,0]);
    expect(hard.scores).toEqual([0,1]);
  }
});
it('moves the cloud layers at different speeds only when visible and motion is allowed',()=>{
  const sky=new PaperSky();
  sky.update(48,0,45,1.3,14,19);
  expect(sky.advance(.05,true)).toBe(false);
  sky.update(84,0,45,1.3,14,19);
  expect(sky.advance(.05,true)).toBe(true);
  const v=sky.uniforms.wind.value.clone();
  expect(v.x).toBeGreaterThan(0);expect(v.y).toBeGreaterThan(v.x);expect(v.z).toBeGreaterThan(v.y);
  expect(sky.advance(.05,false)).toBe(false);
  sky.uniforms.cover.value=0;
  expect(sky.advance(.05,true)).toBe(false);
  expect(sky.uniforms.wind.value).toEqual(v);
  sky.dispose();
});
it('limits large phone and tablet framebuffers without upscaling desktop displays',()=>{
  for(const [w,h] of [[320,568],[390,844],[768,1024],[1024,1366]]){
    const d=density(w,h,3,true,8);
    expect(d).toBe(density(h,w,3,true,8));
    expect(w*h*d*d).toBeLessThanOrEqual(1650000);
    expect(density(w,h,3,true,4)).toBeLessThanOrEqual(1.25);
  }
  expect(density(1920,1080,1,false,8)).toBe(1);
});

it('keeps held keys and simultaneous touches independent while sliding or cancelling',()=>{
  const keys=new PadInputs<string>();
  keys.set('KeyW','gas');keys.set('15','gas');keys.set('16','left');
  keys.set('16','right');keys.delete('15');
  expect(keys.has('gas')).toBe(true);
  expect(keys.has('left')).toBe(false);expect(keys.has('right')).toBe(true);
  keys.delete('KeyW');
  expect(keys.has('gas')).toBe(false);
  expect(keys.has('right')).toBe(true);
  keys.clear();expect(keys.has('right')).toBe(false);
});

it('sounds the horn on each second-finger press while keeping any pedal held',()=>{
  const keys=new PadInputs<string>();
  const finger=(pointerId:number)=>({
    pointerId,currentTarget:{dataset:{},setPointerCapture(){}}
  } as unknown as React.PointerEvent<HTMLButtonElement>);
  for(const action of ['gas','brake','reverse']){
    const pedal=keys.pad(action);
    let sounds=0;
    const horn=keys.pad('horn',()=>sounds++);
    pedal.onPointerDown(finger(1));
    horn.onPointerDown(finger(2));
    expect(sounds).toBe(1);
    horn.onPointerUp(finger(2));
    horn.onPointerDown(finger(3));
    horn.onPointerCancel(finger(3));
    expect(sounds).toBe(2);
    expect(keys.has(action)).toBe(true);
    pedal.onPointerUp(finger(1));
  }
});
