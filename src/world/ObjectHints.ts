import * as T from 'three';
import {keys,spots,type Surprise} from './Surprises';
import type {BuildingRecord} from '@/schemas/citySchema';
import type {Ground} from './PublicRealm';

import {placeForBuilding,places,placeByKey,type Place} from './Places';
type Kind=Surprise|'house'|'place'|'balloon';
type Discovery='apple'|'love';
type Target={key:string;kind:Kind;x:number;y:number;z:number;car?:{x:number;y:number}};
type Hint=Target|{kind:'discovery';key:Discovery;x:number;y:number;z:number};
type Button={el:HTMLButtonElement;target:Hint;u:number;v:number;others:Hint[]};
// All faces of a merged building carry the same record index.
export function buildingAtHit(hit:T.Intersection):BuildingRecord|undefined{
  const records=hit.object.userData.simpleRecords as BuildingRecord[]|undefined;
  if(!records||!hit.face)return;
  const index=(hit.object as T.Mesh).geometry.getAttribute('buildingIndex');
  if(index)return records[Math.round(index.getX(hit.face.a))];
}

function caption(kind:Kind,en:boolean){
  if(kind==='balloon')return en?'Fly in a balloon':'Voar de balão';
  return kind==='place'?(en?'Place':'Local'):kind==='house'?(en?'Unfold house':'Desdobrar casa'):spots[kind][en?1:0];
}
function targetName(t:Hint,en:boolean){
  if(t.kind==='discovery')return t.key==='apple'?(en?'Golden apple':'Maçã dourada'):'Pedro & Inês';
  if(t.kind==='place')return placeByKey(t.key.slice(4))!.name;
  if(t.kind==='bells')return en?'Visit the monastery':'Visitar o Mosteiro';
  if(t.kind==='castle')return en?'Castle of Alcobaça':'Castelo de Alcobaça';
  if(t.kind==='football')return en?'Play football':'Jogar futebol';
  return caption(t.kind,en);
}

export function nearestHint<T extends {u:number;v:number}>(buttons:Iterable<T>,x:number,y:number){
  let best:T|undefined,limit=84**2;
  for(const button of buttons){
    const distance=(button.u-x)**2+(button.v-y)**2;
    if(distance<limit){best=button;limit=distance}
  }
  return best;
}
const height={bells:6,boat:1.6,cafe:2.6,water:3,castle:4,football:1,tennis:1};
export function fixedTargets(){
  const out:Target[]=[];
  for(const kind of keys){
    if(kind==='leaves'||kind==='car')continue;
    const [,,x,y]=spots[kind];
    if(kind==='tennis'){
      for(const i of [-1.5,-.5,.5,1.5])out.push({kind,key:kind+i,x:99.435+i*16.56,y:380.915+i*1.735,z:1.8});
    }else out.push({kind,key:kind,x,y,z:height[kind]});
  }
  out.push({kind:'water',key:'court-pond',x:303,y:385,z:2});
  out.push({kind:'water',key:'garden',x:244.1,y:342,z:3});
  return out;
}

// These places already have a live object at their entrance or on the pitch.
// Both routes lead to the same stories, games and place cards.
const represented=new Set(['abbey','castle','stadium','tennis','artur']);
export function placeTargets():Target[]{
  return places.filter(p=>!represented.has(p.key)).map(p=>({
    kind:'place',key:'poi:'+p.key,x:p.x,y:p.y,z:p.key==='garden'?1.5:9
  }));
}

// Everyday objects still respond to touch, hover and keyboard without an arrow.
export function hasHintArrow(kind:Hint['kind']){
  return kind!=='leaves'&&kind!=='house'&&kind!=='car';
}

export function hintCollision<T extends {u:number;v:number}>(points:T[],u:number,v:number,gap:number){
  return points.find(p=>(p.u-u)**2+(p.v-v)**2<gap*gap);
}

// Project with the very same local transform as the 3D layer. Reuse DOM
// buttons so moving cars retain keyboard focus and a tap never pans the map.
export class ObjectHints {
  private finds=(['apple','love'] as const).map(id=>{
    const el=document.createElement('button');
    el.className='wp-find wp-find-'+id;
    el.type='button';
    el.hidden=true;
    el.onclick=e=>{e.stopPropagation();this.discover?.(id)};
    return {el,id,x:id==='apple'?92:-41,y:id==='apple'?284:231};
  });
  private root=document.createElement('div');
  private buttons=new Map<string,Button>();
  private fixed=fixedTargets();
  private places=placeTargets();
  private showing=false;
  private choices=document.createElement('div');
  private expanded?:Button;
  private select(t:Hint){
    if(t.kind==='discovery')this.discover?.(t.key);
    else this.activate(t);
  }
  private closeChoices=()=>{
    this.expanded?.el.setAttribute('aria-expanded','false');
    this.expanded=undefined;
    this.choices.hidden=true;
    this.choices.replaceChildren();
  };
  private open(button:Button){
    const wasOpen=this.expanded===button;
    this.closeChoices();
    if(!this.showing||!button.others.length){this.select(button.target);return}
    if(wasOpen)return;
    this.expanded=button;
    button.el.setAttribute('aria-expanded','true');
    for(const t of [button.target,...button.others]){
      const name=targetName(t,this.en);
      const el=document.createElement('button');
      el.type='button';el.textContent=name;el.dataset.key=t.key;
      el.onclick=e=>{e.stopPropagation();this.closeChoices();this.select(t)};
      this.choices.append(el);
    }
    this.choices.hidden=false;
    this.choices.style.left=Math.max(6,Math.min(button.u-100,this.container.clientWidth-this.choices.offsetWidth-6))+'px';
    const h=this.choices.offsetHeight;
    const top=button.v>h+90?button.v-h-26:button.v+24;
    this.choices.style.top=Math.max(66,Math.min(top,this.container.clientHeight-h-10))+'px';
    this.choices.querySelector('button')?.focus({preventScroll:true});
  }
  private dismiss=(e:PointerEvent)=>{
    if(this.expanded&&!this.choices.contains(e.target as Node)&&!this.expanded.el.contains(e.target as Node))this.closeChoices();
  };
  private trees:(Target&{tile:{visible:boolean}})[]=[];
  private treeTiles:{box:T.Box3;visible:boolean}[]=[];
  private treeView=new T.Frustum();
  private houses=new WeakMap<BuildingRecord,Target|null>();
  private p=new T.Vector4();
  private matrix=new T.Matrix4();
  private instance=new T.Matrix4();
  private hover=document.createElement('div');
  private cursor?:{x:number;y:number;clientX:number;clientY:number};
  private lastTrace=-Infinity;
  private pending?:number;
  private enabled=false;
  private en=false;
  // Limit mesh queries on high-rate mice and refresh for moving cars.
  private trace=(moving=false)=>{
    if(!this.cursor||!this.enabled)return;
    const elapsed=performance.now()-this.lastTrace;
    if(moving&&elapsed<65){
      // A stationary map may not render another frame after the final move.
      this.pending??=window.setTimeout(()=>{
        this.pending=undefined;
        this.trace(true);
      },Math.ceil(65-elapsed));
      return;
    }
    if(!moving&&elapsed<180)return;
    const {x,y,clientX,clientY}=this.cursor;
    const kind=this.pick(clientX,clientY);
    this.lastTrace=performance.now();
    this.hover.classList.toggle('near',!!kind);
    if(!kind)return;
    const street=typeof kind!=='string'&&'street' in kind;
    this.hover.dataset.kind=typeof kind==='string'?kind:street?'street':'place';
    const label=typeof kind==='string'?caption(kind,this.en):kind.name;
    const span=this.hover.firstElementChild!;
    if(span.textContent!==label)span.textContent=label;
    const margin=street?span.clientWidth/2+6:82;
    this.hover.style.setProperty('--shift',Math.max(margin-x,Math.min(0,this.container.clientWidth-x-margin))+'px');
    this.hover.classList.toggle('below',y<66);
  };
  private pointer?:{x:number;y:number};
  private current?:Button;
  private timer?:number;
  private refresh(){
    const next=this.pointer&&nearestHint(this.buttons.values(),this.pointer.x,this.pointer.y);
    if(next===this.current)return;
    this.current?.el.classList.remove('near');
    next?.el.classList.add('near');
    this.current=next;
  }
  private leave=()=>{
    window.clearTimeout(this.pending);
    this.pending=undefined;
    this.lastTrace=-Infinity;
    this.cursor=undefined;
    this.hover.classList.remove('near');
    this.pointer=undefined;
    this.refresh();
  };
  private move=(e:PointerEvent)=>{
    if(e.buttons&&e.type==='pointermove'){this.leave();return}
    const rect=this.container.getBoundingClientRect();
    const x=e.clientX-rect.left,y=e.clientY-rect.top;
    if(e.pointerType!=='touch'){
      if(!(e.target instanceof HTMLCanvasElement)){this.leave();return}
      this.pointer=undefined;
      this.refresh();
      this.cursor={x,y,clientX:e.clientX,clientY:e.clientY};
      this.hover.style.transform='translate3d('+(x-21)+'px,'+(y-21)+'px,0)';
      window.clearTimeout(this.timer);
      this.trace(true);
      return;
    }
    this.leave();
    this.pointer={x,y};
    this.refresh();
    window.clearTimeout(this.timer);
    if(e.pointerType==='touch')this.timer=window.setTimeout(this.leave,1500);
  };
  private exit=(e:PointerEvent)=>{if(e.pointerType!=='touch')this.leave()};
  constructor(private container:HTMLElement,private activate:(target:Target)=>void,
    private pick:(x:number,y:number)=>Kind|Place|{street:true;name:string}|undefined,
    private discover?:(id:'apple'|'love')=>void){
    this.hover.className='wp-target wp-hover';
    this.hover.setAttribute('aria-hidden','true');
    this.hover.appendChild(document.createElement('span'));
    this.choices.className='wp-hint-choices';
    this.choices.hidden=true;
    this.choices.onkeydown=e=>{
      if(e.key==='Escape'){this.expanded?.el.focus({preventScroll:true});this.closeChoices()}
    };
    this.root.append(this.hover,this.choices,...this.finds.map(f=>f.el));
    this.root.className='wp-hints';
    container.appendChild(this.root);
    container.addEventListener('pointermove',this.move);
    container.addEventListener('pointerdown',this.move);
    container.addEventListener('pointerdown',this.dismiss);
    container.addEventListener('pointerleave',this.exit);
    container.addEventListener('pointercancel',this.leave);
  }
  setTrees(points:number[][],ground:Ground){
    const tiles=new Map<string,{box:T.Box3;visible:boolean}>();
    const point=new T.Vector3();
    this.trees=points.map(([x,y,h],i)=>{
      const key=Math.floor(x/100)+','+Math.floor(y/100);
      let tile=tiles.get(key);
      if(!tile){tile={box:new T.Box3(),visible:true};tiles.set(key,tile)}
      const z=ground(x,y)+Math.min(18,h)*.88;
      tile.box.expandByPoint(point.set(x,y,z));
      return {key:'tree'+i,kind:'leaves',x,y,z,tile};
    });
    this.treeTiles=[...tiles.values()];
  }
  clear(){
    this.leave();
    this.enabled=false;
    for(const f of this.finds)f.el.hidden=true;
    if(this.expanded)this.closeChoices();
    if(this.buttons.size){this.root.replaceChildren(this.hover,this.choices,...this.finds.map(f=>f.el));this.buttons.clear()}
  }
  dispose(){
    window.clearTimeout(this.timer);
    this.container.removeEventListener('pointermove',this.move);
    this.container.removeEventListener('pointerdown',this.move);
    this.container.removeEventListener('pointerdown',this.dismiss);
    this.container.removeEventListener('pointerleave',this.exit);
    this.container.removeEventListener('pointercancel',this.leave);
    this.clear();this.root.remove();
  }
  draw(proj:T.Matrix4,world:T.Matrix4,w:number,h:number,zoom:number,pitch:number,en:boolean,
    ground:Ground,buildings:BuildingRecord[],local:(lon:number,lat:number)=>{x:number;y:number},
    cars?:T.InstancedMesh,sources?:({id:number;x:number;y:number}|undefined)[],show=false,
    balloon?:{x:number;y:number;z:number}){
    if(this.showing!==show||this.en!==en){
      this.closeChoices();
      this.showing=show;
      this.root.classList.toggle('show-pistas',show);
    }
    this.enabled=true;this.en=en;this.trace();
    this.matrix.multiplyMatrices(proj,world);
    for(const {el,id,x,y} of this.finds){
      if(show){if(!el.hidden)el.hidden=true;continue}
      const p=this.p.set(x,y,ground(x,y)+2,1).applyMatrix4(this.matrix);
      el.hidden=zoom<18||p.w<=0||Math.abs(p.x)>p.w||Math.abs(p.y)>p.w||p.w>h*3.2;
      if(el.hidden)continue;
      const label=id==='apple'?(en?'Golden apple':'Maçã dourada'):'Pedro & Inês';
      if(el.title!==label){el.title=label;el.setAttribute('aria-label',label)}
      el.style.transform='translate3d('+((1+p.x/p.w)*w/2-22)+'px,'+((1-p.y/p.w)*h/2-22)+'px,0)';
    }
    const used=new Set<string>(),occupied:Button[]=[];
    const add=(target:Hint,absolute=false)=>{
      const {x,y,z,key,kind}=target;
      const p=this.p.set(x,y,absolute?z:ground(x,y)+z,1).applyMatrix4(this.matrix);
      if(p.w<=0||Math.abs(p.z)>p.w||Math.abs(p.x)>p.w||Math.abs(p.y)>p.w)return;
      if(pitch>66&&p.w>h*3.2)return;
      // Keep the tap area on screen even when the object is at the very edge.
      const px=Math.round((1+p.x/p.w)*w/2),py=Math.round((1-p.y/p.w)*h/2);
      const arrow=show&&hasHintArrow(kind);
      const u=arrow?Math.max(22,Math.min(w-22,px)):px;
      const v=arrow?Math.max(29,Math.min(h-22,py-20)):py-11;
      if(!arrow&&(u<13||u>w-13||v<14||v>h-25))return;
      const gap=!show&&zoom<18?60:42;
      const neighbour=hintCollision(occupied,u,v,gap);
      if(neighbour){
        // Nearby courts and fountains share an action, but each named stop is distinct.
        const duplicate=(kind==='tennis'||kind==='water')&&
          (neighbour.target.kind===kind||neighbour.others.some(t=>t.kind===kind));
        if(arrow&&!duplicate)neighbour.others.push(target);
        return;
      }
      used.add(key);
      let button=this.buttons.get(key);
      if(!button){
        const el=document.createElement('button');
        el.type='button';el.className='wp-target';el.dataset.kind=kind;
        el.appendChild(document.createElement('span'));
        if(kind==='discovery'){
          const icon=document.createElement('i');
          icon.className='wp-find wp-find-'+key;
          el.append(icon);
        }
        el.dataset.key=key;
        if(hasHintArrow(kind))el.classList.add('wp-arrow');
        button={el,target,u,v,others:[]};
        el.onclick=e=>{e.stopPropagation();this.open(button!)};
        this.root.appendChild(el);this.buttons.set(key,button);
      }
      if(this.expanded===button&&(Math.abs(u-button.u)>1||Math.abs(v-button.v)>1))this.closeChoices();
      button.target=target;button.u=u;button.v=v;button.others.length=0;
      occupied.push(button);
      const margin=show?114:82;
      button.el.style.setProperty('--shift',Math.max(margin-u,Math.min(0,w-u-margin))+'px');
      button.el.classList.toggle('below',v<66);
      button.el.style.transform='translate3d('+(u-21)+'px,'+(v-21)+'px,0)';
    };
    if(show||zoom>=16.25){
      for(const t of this.fixed)add(t);
      if(show&&balloon)add({kind:'balloon',key:'balloon',x:balloon.x,y:balloon.y,z:balloon.z+13.3},true);
      for(const t of this.places)add(t);
      if(show)for(const {x,y,id} of this.finds)add({x,y,key:id,kind:'discovery',z:2});
    }
    if(zoom>=17.8&&cars)for(let i=0;i<cars.count;i++){
      cars.getMatrixAt(i,this.instance);
      const m=this.instance.elements,car=sources?.[i];
      add({x:m[12],y:m[13],z:m[14]+1.72,kind:'car',key:car?'car'+car.id:'park'+i,car},true);
    }
    if(zoom>=18.3){
      // Keep input order for overlapping tap targets, but skip projecting
      // thousands of points whose entire tile lies outside the screen.
      this.treeView.setFromProjectionMatrix(this.matrix);
      for(const tile of this.treeTiles)tile.visible=this.treeView.intersectsBox(tile.box);
      for(const t of this.trees)if(t.tile.visible)add(t,true);
    }
    if(zoom>=18.6)for(const building of buildings){
      let target=this.houses.get(building);
      if(target===undefined){
        const {x,y}=local(...building.centroid);
        target=placeForBuilding(building.id)?null:{
          key:building.id,kind:'house',x,y,z:ground(x,y)+(building.heightM+1)
        };
        this.houses.set(building,target);
      }
      if(target)add(target,true);
    }
    for(const b of occupied){
      let label=show||b.target.kind==='place'||b.target.kind==='discovery'?targetName(b.target,en):caption(b.target.kind,en);
      if(b.others.length){
        const count=String(b.others.length+1);
        if(b.el.dataset.count!==count)b.el.dataset.count=count;
        if(!b.el.hasAttribute('aria-expanded'))b.el.setAttribute('aria-expanded','false');
        label+=' · '+b.others.map(t=>targetName(t,en)).join(' · ');
      }else if(b.el.dataset.count){
        if(this.expanded===b)this.closeChoices();
        delete b.el.dataset.count;b.el.removeAttribute('aria-expanded');
      }
      if(b.el.getAttribute('aria-label')!==label){
        if(this.expanded===b)this.closeChoices();
        b.el.firstElementChild!.textContent=b.others.length>2
          ?(b.others.length+1)+(en?' activities':' atividades'):label;
        b.el.setAttribute('aria-label',label);
      }
    }
    if(this.expanded&&!used.has(this.expanded.target.key))this.closeChoices();
    for(const [key,b] of this.buttons)if(!used.has(key)){b.el.remove();this.buttons.delete(key)}
    this.refresh();
  }
}
