import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {Views} from '@/components/Views';
import {BookLogo} from '@/components/BookLogo';
import {MapTools} from '@/components/FullscreenButton';
import {CameraAxes} from '@/components/CameraAxes';
import Visit from '@/abbey/Visit';
import type {CityWorldLayer} from '@/world/CityWorld';

const noop=()=>{};
it('keeps the active city accessible even when the compact book omits its ribbon',()=>{
  for(const city of ['Alcobaça','Óbidos']){
    const html=renderToStaticMarkup(createElement(BookLogo,{title:'WanderPop',city}));
    expect(html).toContain(`alt="WanderPop · ${city} · Portugal"`);
    expect(html).toContain(`${city.toUpperCase()} · PORTUGAL`);
    expect(html).toContain('/pop-up-book-compact.webp');
  }
});
function city(en:boolean,alcobaca=true,local=true){
  return renderToStaticMarkup(createElement(Views,{
    en,alcobaca,city:local,onPlace:noop,onDrive:noop,onFly:noop,onWalk:noop,onSound:noop,
    onStreet:noop,onAmbient:noop,onView:noop,onOrbit:noop,
    street:false,ambient:true,sound:true,count:4,
    onPassport:alcobaca?noop:undefined,onAbout:noop,journey:()=>null
  }));
}
function shortcuts(html:string,open=true){
  expect(html).toContain(`aria-expanded="${open}"`);
  expect(html.includes('inert="" class="kit-fan"')).toBe(!open);
  return Array.from(html.matchAll(/class="kit-choice" data-testid="([^"]+)"/g),m=>m[1]);
}
it('keeps full screen outside the backpack and labels both hint states',()=>{
  for(const en of [false,true]){
    expect(city(en)).not.toContain('data-testid="fullscreen"');
    const render=(hints:boolean,toggle?:()=>void)=>renderToStaticMarkup(createElement(MapTools,{en,hints,toggle}));
    expect(render(false)).toContain(en?'Full screen':'Ecrã inteiro');
    expect(render(false)).not.toContain('data-testid="hints"');
    expect(render(false,noop)).toContain(en?'Show hints':'Mostrar pistas');
    expect(render(true,noop)).toContain(en?'Hide hints':'Ocultar pistas');
    expect(render(true,noop)).toContain('aria-pressed="true"');
  }
});
it('keeps language and weather beside hints in both languages',()=>{
  for(const en of [true,false]){
    const toolbar=renderToStaticMarkup(createElement(MapTools,{en,toggle:noop,onLanguage:noop,
      conditions:{clouds:21,hour:15,onHour:noop,onClouds:noop}}));
    for(const id of ['language','weather','hints'])expect(toolbar).toContain('data-testid="'+id+'"');
    expect(toolbar).toContain(en?'Português':'English');
    expect(toolbar).toContain(en?'Weather':'Tempo');
  }
});
it('opens the city with all six shortcuts available in both languages',()=>{
  for(const en of [false,true]){
    const html=city(en);
    expect(shortcuts(html)).toEqual(['walk','drive','fly','views','passport','more']);
    expect(html).toContain(en?'Free walk':'Passeio a pé');
    expect(html).toContain('4/10');
  }
});
it('does not offer local travel modes on the regional map or in another city',()=>{
  expect(shortcuts(city(false,true,false))).toEqual(['views','passport','more']);
  expect(shortcuts(city(false,false))).toEqual(['more']);
});
it('keeps the abbey exit and movement controls outside the folded menu',()=>{
  const html=renderToStaticMarkup(createElement(Visit,{en:false,world:{} as CityWorldLayer,hour:14,muted:true,exit:noop}));
  expect(shortcuts(html,false)).toEqual(['abbey-story','abbey-guide','abbey-finds','abbey-map','abbey-book','abbey-sound']);
  expect(html).toContain('data-testid="abbey-exit"');
  expect(html).toContain('aria-label="Avançar"');
});
it('keeps zoom and rotation tucked beneath a single accessible compass button',()=>{
  const html=renderToStaticMarkup(createElement(CameraAxes,{en:true,adjust:noop,zoomIn:noop,zoomOut:noop}));
  expect(html.match(/<button/g)).toHaveLength(1);
  expect(html).toContain('Rotate and tilt camera');
});
