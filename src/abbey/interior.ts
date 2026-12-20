import * as T from 'three';
import type {CityWorldLayer} from '@/world/CityWorld';
import {MiniatureTraveler} from '@/character/Traveler';
import {buildRoom} from './architecture';
import {Paper,group} from './paper';
import {floor,free,rooms,route,approach,entryPath,nextDoor,stopAt,churchJoin,churchOffset,churchSpan,type Point} from './layout';
import {bakeContacts} from './cardStock';
import {AbbeySound} from './sound';

const clamp=T.MathUtils.clamp;
const rad=Math.PI/180;
type Room=ReturnType<typeof buildRoom>;
export class Interior {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(64,1,.045,125);
  readonly sound=new AbbeySound();
  private paper:Paper;
  private cache=new Map<number,Room>();
  private visitor:MiniatureTraveler;
  private light=new T.DirectionalLight('#fff0cb',2.2);
  private sky=new T.HemisphereLight('#fbfdff','#d9d4c7',1.64);
  private glow=new T.PointLight('#ff9a45',0,18);
  private dust:T.Points<T.BufferGeometry,T.PointsMaterial>;
  private warmup=0;
  private time=0;
  private position={x:0,z:0};
  private yaw=0;
  private tilt=.012;
  private range=5.5;
  private path:Point[]=[];
  private arrival?:()=>void;
  private intro?:ReturnType<typeof entryPath> & {time:number};
  private shot=-1;
  private blend=0;
  private origin=new T.Vector3();
  private facing=new T.Quaternion();
  private current!:Room;
  private adjoining?:Room;
  private churchContacts?:T.DataTexture;
  private ray=new T.Raycaster();
  id=0;
  eyes=false;
  constructor(private world:CityWorldLayer,private hour:number,private still:boolean,private visit:(id:number,continuous:boolean)=>void,private leave:()=>void){
    const compact=matchMedia('(pointer:coarse)').matches;
    this.paper=new Paper(world.materials.packedMasksTexture,compact);
    this.visitor=new MiniatureTraveler(world.materials);
    const pivot=group(this.scene);
    pivot.rotation.x=-Math.PI/2;pivot.add(this.visitor.root);
    this.scene.background=new T.Color(hour<7||hour>19?'#455670':'#a9dce6');
    this.scene.add(this.sky,this.light,this.glow);
    const geo=new T.BufferGeometry();
    const count=still?0:compact?48:160;
    const points=Array.from({length:count},()=>[Math.random()*14-7,Math.random()*9,Math.random()*22-11]).flat();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    this.dust=new T.Points(geo,new T.PointsMaterial({color:'#fff8cb',size:.04,opacity:.6,transparent:true,depthWrite:false}));
    this.scene.add(this.dust);
    this.enter(0);
    world.showInterior(this);
  }
  private load(id:number){
    let room=this.cache.get(id);
    if(!room){
      room=buildRoom(this.paper,id);
      this.cache.set(id,room);
    }
    return room;
  }
  enter(id:number,from=-2,walkingAcross=false){
    window.clearTimeout(this.warmup);
    this.stop();
    this.current?.root.removeFromParent();
    this.adjoining?.root.removeFromParent();
    this.adjoining=undefined;
    this.current=this.load(id);
    this.current.root.position.z=0;
    this.scene.fog=new T.FogExp2('#fff0d6',id<2?.005:.006);
    this.scene.add(this.current.root);
    this.id=id;
    this.shot=-1;this.blend=0;
    this.current.past.visible=false;
    const links=this.current.doors.map(d=>d.link);
    const path=entryPath(id,from);
    if(id<2){
      // Both halves stay in view. Only the active stop owns controls and stories.
      const other=this.adjoining=this.load(1-id);
      other.root.position.z=churchOffset(id);
      other.past.visible=false;
      this.scene.add(other.root);
      this.churchContacts??=bakeContacts(1,[...this.load(1).blocks,
        ...this.load(0).blocks.map(b=>({...b,z:b.z+churchSpan}))],true);
      this.paper.stock.room(id,this.churchContacts);
      if(!churchJoin(id,from))other.reveal.start({x:path.start.x,z:path.start.z-churchOffset(id)},this.still);
    }else{
      this.churchContacts?.dispose();this.churchContacts=undefined;
      this.paper.stock.room(id,this.current.contacts);
    }
    if(!churchJoin(id,from))this.current.reveal.start(path.start,this.still);
    if(walkingAcross){
      this.position={x:this.position.x,z:this.position.z+churchOffset(id)};
      this.intro=undefined;
    }else{
      this.position=path.end;
      this.intro=this.still?undefined:{...path,time:0};
      this.tilt=id===6?.21:id===8?.26:id===0?.216:id===1?.09:.13;
      this.yaw=path.yaw;
    }
    this.visit(id,walkingAcross);
    // Keep at most two neighbouring rooms warm, including the last one if possible.
    const priority=(n:number)=>churchJoin(id,n)?0:n===from?1:2;
    const near=links.map(q=>q.to).filter(n=>n>=0).sort((a,b)=>priority(a)-priority(b)).slice(0,2);
    for(const [key,room] of this.cache)if(key!==id&&!near.includes(key)){
      room.dispose();this.cache.delete(key);
    }
    this.warmup=window.setTimeout(()=>near.forEach(n=>this.load(n)),550);
  }
  through(to:number){
    if(to<0)this.leave();else this.enter(to,this.id);
  }
  faceLandmark(index:number){
    const target=this.current.details[index].target;
    this.position={x:target.x+(index===3?-4:target.x>0?-3:3),z:index===3?5:10.4};
    this.yaw=Math.atan2(target.x-this.position.x,this.position.z-target.z);
    this.tilt=index===3?.34:.07;
    this.intro=undefined;
  }
  stop(){this.path=[];this.arrival=undefined}
  guide(done:()=>void,goal=this.id){
    const door=goal===this.id?undefined:nextDoor(this.id,goal);
    const end=door?approach(door):stopAt(this.id);
    this.path=route(this.position,this.id,this.current.blocks,end);
    this.arrival=door?()=>{
      this.through(door.to);
      this.guide(done,goal);
    }:done;
    if(!this.path.length)this.position=end;
  }
  adjust(turn:number,tilt:number,scale=1){
    this.intro=undefined;
    this.yaw+=turn*rad;
    this.tilt=clamp(this.tilt+tilt*rad,-1.13,1.31);
    this.range=clamp(this.range*scale,1.15,7);
  }
  private walk(dt:number,forward:number,turn:number){
    const p=this.position;
    if(this.arrival){
      const target=this.path[0];
      if(!target){
        const reached=this.arrival;
        this.stop();this.yaw=0;this.tilt=0;reached();return false;
      }
      const dx=target.x-p.x,dz=target.z-p.z,dist=Math.hypot(dx,dz);
      if(dist>.01){
        const delta=Math.atan2(dx,-dz)-this.yaw;
        this.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*11);
      }
      const ratio=Math.min(1,dt*5.6/Math.max(.001,dist));
      p.x+=dx*ratio;p.z+=dz*ratio;
      if(ratio===1)this.path.shift();
      return true;
    }
    this.yaw+=turn*dt*1.88;
    const step=forward*dt*3.65;
    const x=p.x+Math.sin(this.yaw)*step,z=p.z-Math.cos(this.yaw)*step;
    if(this.walkable(x,p.z,.39))p.x=x;
    if(step&&this.adjoining&&Math.abs(p.x)<rooms[0][3]-.4&&
      (this.id===0?z<=-30:z>=14)&&this.walkable(p.x,z,.39)){
      p.z=z;
      this.enter(1-this.id,this.id,true);
      return true;
    }
    if(this.walkable(p.x,z,.39))p.z=z;
    if(step)for(const {link} of this.current.doors){
      const u=p.x-link.x,v=p.z-link.z;
      if(!churchJoin(this.id,link.to)&&Math.abs(u*link.dz-v*link.dx)<1.42&&
        u*link.dx+v*link.dz>-.8&&step*(link.dx*Math.sin(this.yaw)-link.dz*Math.cos(this.yaw))>0){
        this.through(link.to);break;
      }
    }
    return !!step;
  }
  private walkable(x:number,z:number,radius:number){
    if(this.adjoining&&Math.abs(x)<rooms[0][3]-radius&&Math.abs(z-(this.id===0?-30:14))<=radius){
      return [this.current,this.adjoining].every((room,i)=>room.blocks.every(b=>
        Math.abs(b.x-x)>=b.w/2+radius||Math.abs(b.z+i*churchOffset(this.id)-z)>=b.d/2+radius));
    }
    if(this.adjoining&&(this.id===0?z< -30:z>14))
      return free({x,z:z-churchOffset(this.id)},1-this.id,this.adjoining.blocks,radius);
    return free({x,z},this.id,this.current.blocks,radius);
  }
  private follow(progress:number){
    const {x,z}=this.position;
    const y=floor(this.id,z,x),dx=Math.sin(this.yaw),dz=-Math.cos(this.yaw);
    const focus=new T.Vector3(x,y+1.56,z);
    const dir=new T.Vector3(dx*Math.cos(this.tilt),Math.sin(this.tilt),dz*Math.cos(this.tilt));
    const offset=dir.clone().multiplyScalar(-this.range);
    offset.y+=1.36;
    const length=offset.length();
    offset.normalize();
    let reach=0;
    if(!this.eyes)for(let k=.16;k<=length;k+=.16){
      const pos=focus.clone().addScaledVector(offset,k);
      if(pos.y<floor(this.id,pos.z,pos.x)+.23||pos.y>rooms[this.id][5]-.24||
        !this.walkable(pos.x,pos.z,.23))break;
      reach=k;
    }
    this.visitor.root.visible=reach>.85;
    this.camera.position.copy(focus).addScaledVector(offset,reach);
    const target=focus.addScaledVector(dir,reach>.85?3:1);
    if(this.intro){
      // Move from the incoming corridor to the collision-safe follow pose.
      const {start}=this.intro;
      const behind=this.eyes?0:this.intro.behind;
      const height=floor(this.id,start.z,start.x)+1.56;
      const eye=new T.Vector3(start.x-dx*behind,height+(this.eyes?0:.84),start.z-dz*behind);
      this.camera.position.lerp(eye,1-progress);
      target.lerp(new T.Vector3(start.x+dx*2,height-(this.eyes?0:.58),start.z+dz*2),1-progress);
      target.y+=.38*Math.sin(progress*Math.PI);
    }
    this.camera.lookAt(target);
  }
  private inspect(index:number,drift:number){
    const target=this.current.details[index].target.clone();
    const eye=target.clone();
    const width=rooms[this.id][3];
    eye.x+=target.x>0?-2.45:2.45;
    eye.x=clamp(eye.x+drift,-width+1,width-1);
    eye.z+=3.5;
    eye.y+=target.y>this.current.base+3?-1.6:1.35;
    if(Math.abs(target.x)>width-4)eye.x=target.x*.45;
    if(this.current.details[index].kind==='canal')eye.y=3;
    const kind=this.current.details[index].kind;
    if(kind==='rose'){
      if(this.id===0)eye.set(0,10,target.z-8);
      else eye.set(width-8,10,target.z);
    }
    if(kind==='hood')eye.set(0,2.1,13);
    if(kind==='pot')eye.set(.24,2.89,5.81);
    if(kind==='pulpit')eye.set(-5.3,3.54,4);
    if(kind==='altar')eye.set(1.46,2.39,target.z+5.54);
    if(kind==='book'||kind==='charter')eye.set(target.x+.39,3.04,target.z+1.87);
    if(kind==='tomb'){
      const wide=this.camera.aspect>=1;
      eye.set(target.x+(index?1:-1)*(wide?3.9:4.7),2.87,target.z+(wide?3.19:4.52));
      target.y=wide?.68:1.04;
    }
    if(kind==='bernard'){
      eye.set(target.x,4.14,target.z+10.53);
      target.y=this.camera.aspect<1?3.67:2.08;
    }
    if(kind==='pool'&&this.id===3)eye.set(-2.2,2.35,-14);
    if(kind==='garden')eye.set(0,3,-2);
    if(kind==='pool'&&this.id===8)eye.set(1.35,3.1,-6.8);
    if(kind==='column'&&this.id===0)eye.y=9;
    this.camera.position.copy(eye);this.camera.lookAt(target);
  }
  private steam(motion:number,visible:boolean){
      const {effect}=this.current;
      effect.position.set(0,1.13,3);
      effect.children.forEach((obj,i)=>{
        if(obj.name!=='steam')return;
        const rise=(motion*.55+i*.19)%1;
        obj.visible=visible;
        obj.position.set(.35*Math.sin(motion+i),1.2+rise*1.6,.19*Math.cos(i));
        obj.scale.setScalar(.32*Math.sin(rise*Math.PI));
      });
    }
  private history(t:number){
    if(this.id===8)this.current.past.children.forEach(child=>child.visible=true);
    const {base,past,cast,effect}=this.current;
    const id=this.id;
    const phase=Math.floor(t/12),u=t%12/12;
    const amount=clamp(Math.min((t-8)/4,(72-t)/5),0,1);
    past.visible=amount>0;
    past.scale.y=Math.max(.001,amount);
    past.position.y=base*(1-past.scale.y);
    const motion=this.still?0:t;
    cast.forEach(({root,pose},i)=>{
      const seated=[4,5,7].includes(id)&&phase>=2&&phase<5&&!(id===7&&i===0);
      const walking=!seated&&(phase===1||phase===5||id===3||id===6);
      const x=i===0?-.92:i===1?1.08:2.31;
      const z=walking?2.1-4*(this.still?.5:phase===5?1-u:u):i===0?0:-1;
      root.position.set(x,base,z);
      root.rotation.y=walking?(phase===5?0:Math.PI):i?-.59:.52;
      if(id===2&&i===0){
        const step=this.still?1:clamp(Math.min((t-12)/8,(68-t)/8),0,1);
        root.position.set(3.1-4*step,1-step,-.4+.4*step);
        root.rotation.y=-1.05+step*1.55;
      }
      if(id===8&&i===0){root.position.set(-1.22,0,2.54);root.rotation.y=1.16}
      if(id===7&&i===0&&phase>=2){
        const climb=this.still?1:clamp((t-24)/10,0,1);
        root.position.set(-8.68,.28+2.24*climb,2.6-3.2*climb);
        root.rotation.y=Math.PI*clamp((1-climb)*7,0,1);
      }
      if(id===6&&phase<3){root.rotation.x=-Math.PI/2;root.position.set(i?2.6:-2.6,base+1.43,.5)}
      else root.rotation.x=0;
      pose(motion,walking||id===7&&!i&&phase===2,seated);
    });
    effect.position.set(-3.1,base+1.4,2);
    effect.visible=[0,8,9].includes(id);
    if(id===9){
      effect.position.set(-2,.45,8-motion%16);
      past.getObjectByName('wheel')!.rotation.z=motion;
    }
    if(id===0)effect.position.set(-3,1+clamp((motion-30)/18,0,1)*5,-1.34);
    if(id===8)this.steam(motion,t>=31);
    this.glow.position.copy(effect.position);
    this.glow.intensity=amount*(id===8?18:6)*(1+.12*Math.sin(motion*7));
    const drift=this.still?0:Math.sin(u*Math.PI)*.65;
    if(id===8&&phase===0){
      this.camera.position.set(drift,2,13);this.camera.lookAt(0,6,3);
    }else if(id===2&&(phase===1||phase===5)){
      const king=cast[0].root.position;
      this.camera.position.set(king.x+1,2.1,king.z+4.8);
      this.camera.lookAt(king.x,king.y+1.25,king.z);
    }else if(id===7&&(phase===2||phase===3)){
      this.camera.position.set(-5.8+drift,3.66,5.6);
      this.camera.lookAt(-8.68,2.52,.8);
    }else if(id===0&&phase===3){
      this.camera.position.set(-.55,3.8,4);
      this.camera.lookAt(effect.position);
    }else if(id===9&&phase===4){
      this.camera.position.set(.1,2.2,.91);
      this.camera.lookAt(-2,1.1,-3);
    }else if(phase===3||phase===4){
      if(id===9){
        this.camera.position.set(.5,2.8,effect.position.z+4);this.camera.lookAt(effect.position);
      }else this.inspect(phase===3?0:1,drift);
    }else{
      const wide=phase===0||phase===5;
      const high=id<2||id===8;
      const kitchen=id===8&&phase===2;
      this.camera.position.set((kitchen?-.6:phase===2?2:-1)+drift,base+(wide?3.4:2.08),wide?Math.min(9,rooms[id][4]-1):kitchen||this.camera.aspect<1?7.2:5.2);
      this.camera.lookAt(kitchen?-1:0,base+(wide&&high?4.7:1.37),wide?-4:0);
    }
  }
  frame(dt:number,forward:number,turn:number,story:number,detail:number,paused:boolean){
    const t=this.time+=paused?0:dt;
    let walking=false;
    if(story>=0||detail>=0||forward||turn)this.intro=undefined;
    if(!paused&&story<0&&detail<0){
      if(this.intro){
        this.intro.time+=dt;
        if(this.intro.time>=this.intro.duration)this.intro=undefined;
        walking=true;
      }
      else walking=this.walk(dt,forward,turn);
    }
    const intro=this.intro;
    const phase=intro?intro.time/intro.duration:1;
    const progress=T.MathUtils.smoothstep(phase,0,1);
    const x=intro?T.MathUtils.lerp(intro.start.x,intro.end.x,progress):this.position.x;
    const z=intro?T.MathUtils.lerp(intro.start.z,intro.end.z,progress):this.position.z;
    this.visitor.update(x,-z,this.yaw/rad,walking,dt,.7,1,floor(this.id,z,x),20,this.still,true);
    const room=this.current;
    if(story>=0||detail>=0){room.reveal.finish();this.adjoining?.reveal.finish()}
    else if(!paused){room.reveal.advance(dt);this.adjoining?.reveal.advance(dt)}
    room.doors.forEach(({link,leaves})=>{
      const distance=Math.hypot(link.x-x,link.z-z);
      const proximity=clamp((4-distance)/2,0,1);
      const amount=intro?.door?.to===link.to
        ?T.MathUtils.smoothstep(phase,0,.29)*T.MathUtils.lerp(1,proximity,T.MathUtils.smoothstep(phase,.78,1))
        :proximity;
      leaves.forEach((leaf,j)=>leaf.rotation.y=(j?-1:1)*amount*1.45);
    });
    const day=clamp(Math.sin((this.hour-6)*Math.PI/14),.12,1);
    const historic=story>=0&&story>8&&story<69;
    this.paper.stock.daylight(historic?.24:day);
    this.light.color.set(historic?'#ffbf7e':'#fff1d2');
    this.light.position.set(6,7,Math.cos(this.hour*.21)*6);
    this.light.intensity=historic?1.38:day*1.65;
    this.sky.intensity=historic?(this.id===6?.69:1.13):.82+day*1.03;
    this.dust.rotation.y=t*.025;
    room.past.visible=false;this.glow.intensity=0;
    if(this.id===2)room.details[1].part.visible=story<12||story>=68;
    const shot=story<0?-1:Math.floor(story/12);
    if(shot!==this.shot){
      this.origin.copy(this.camera.position);
      this.facing.copy(this.camera.quaternion);
      this.blend=this.still?0:1;
      this.shot=shot;
    }
    room.details.forEach((obj,i)=>obj.animate(this.still?0:story>=0?story:t,detail===i||story>=0&&Math.floor(story/12)===i+3));
    if(story>=0||detail>=0){
      this.visitor.root.visible=false;
      if(story>=0){
        this.history(story);
        if(this.id===1){room.past.position.z=7;this.camera.position.z+=7}
      }
      else {
        this.inspect(detail,0);
        if(this.id===8&&detail===0){
          room.past.visible=true;
          room.past.scale.y=1;
          room.past.children.forEach(child=>child.visible=child===room.effect);
          this.steam(this.still?0:t,true);
        }
      }
    }else this.follow(progress);
    if(this.blend>0){
      if(!paused)this.blend=Math.max(0,this.blend-dt*1.35);
      const weight=T.MathUtils.smoothstep(this.blend,0,1);
      this.camera.position.lerp(this.origin,weight);
      this.camera.quaternion.slerp(this.facing,weight);
    }
    this.camera.updateMatrixWorld();
    if(!paused)this.sound.tick(this.id,walking);
    this.world.paintInterior();
  }
  markers(elements:(HTMLButtonElement|null)[],width:number,height:number){
    const placed:Point[]=[];
    [...this.current.details,...this.current.doors].forEach(({target},index)=>{
      const marker=elements[index];
      if(!marker)return;
      const pos=target.clone().project(this.camera);
      const x=(1+pos.x)*width/2;
      let y=(1-pos.y)*height/2-36;
      if(!this.eyes&&Math.abs(x-width/2)<52&&y>height*.55)y=height*.55;
      while(placed.some(p=>Math.hypot(p.x-x,p.z-y)<49))y-=50;
      const door=index>=this.current.details.length;
      const behind=door&&this.id<2&&churchJoin(this.id,this.current.doors[index-this.current.details.length].link.to)&&
        (target.z-this.position.z)*Math.cos(this.yaw)>0;
      marker.hidden=behind||target.distanceTo(this.camera.position)>(door?20:24)||!!this.intro||
        (!door&&this.current.reveal.active)||pos.z>1||pos.z<0||x<24||x>width-80||y<85||y>height-95;
      if(!marker.hidden)placed.push({x,z:y});
      if(!marker.hidden)marker.style.transform='translate('+Math.round(x-22)+'px,'+Math.round(y-22)+'px)';
    });
  }
  pick(x:number,y:number,churchDetail:(index:number)=>void){
    this.ray.setFromCamera(new T.Vector2(x,y),this.camera);
    const roots=this.adjoining?[this.current.root,this.adjoining.root]:[this.current.root];
    const hit=this.ray.intersectObjects(roots,true).find(h=>{
      let o:T.Object3D|null=h.object;
      while(o){if(!o.visible)return false;o=o.parent}
      return true;
    });
    if(!hit)return -1;
    let node:T.Object3D|null=hit.object;
    while(node){
      const detail=this.current.details.findIndex(item=>item.node===node);
      if(detail>=0)return detail;
      if(this.id===0&&this.adjoining){
        const index=this.adjoining.details.findIndex(item=>item.node===node);
        if(index>=0){churchDetail(index);return -1}
      }
      const door=this.current.doors.findIndex(pair=>pair.leaves.includes(node as T.Group));
      if(door>=0){
        this.through(this.current.doors[door].link.to);
        return -1;
      }
      node=node.parent;
    }
    return this.current.details.findIndex(obj=>obj.target.distanceTo(hit.point)<1.9);
  }
  dispose(){
    window.clearTimeout(this.warmup);
    this.world.showInterior();
    this.sound.dispose();
    this.churchContacts?.dispose();
    this.cache.forEach(room=>room.dispose());
    this.visitor.dispose();this.paper.dispose();
    this.dust.geometry.dispose();this.dust.material.dispose();
  }
}
