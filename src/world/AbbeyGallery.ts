import type {Face,Point} from './PaperFootprint';
import {Cards,ivory,wood,cream} from './CardModel';

type Wall=(x:number,y:number,z:number)=>Point;
const stone='#dfc39e',shade='#674e39',glass='#496271';
export const cloisterIds=new Set(['osm_way_1120421641','osm_way_1120540577']);

// Draw arcades on the mapped courtyard edges, retaining the polygonal lavabo.
export function abbeyGallery(id:string,edge:number,len:number,top:number,
  floor:(x:number)=>number,point:Wall,face:Face){
  const cloister=cloisterIds.has(id);
  const inward=id==='osm_way_1120421641'?edge===3:edge>=10;
  if(cloister&&!inward)return;
  const m=new Cards((points,c)=>face(points.map(([x,y,z])=>point(x,y,z)),c));
  const base=floor(len/2),h=top-base;
  if(h<3||len<1.6)return;
  const arch=(x:number,z:number,w:number,height:number,depth:number,colour:string,gothic=false)=>{
    const spring=z+height-(gothic?w*.73:w*.5);
    const points:Point[]=[point(x-w/2,-depth,z),point(x+w/2,-depth,z)];
    for(let i=0;i<=12;i++){
      const a=i*Math.PI/12;
      const dx=gothic?Math.sign(6-i)*w*(Math.cos(Math.min(i,12-i)*Math.PI/18)-.5):w/2*Math.cos(a);
      const dz=gothic?w*.84*Math.sin(Math.min(i,12-i)*Math.PI/18):w/2*Math.sin(a);
      points.push(point(x+dx,-depth,spring+dz));
    }
    face(points,colour);
  };
  m.box(len/2,-.18,top-.43,len,.54,.32,cream);
  if(!cloister){
    // Lateral clerestory, with buttresses in the wider bays.
    const n=Math.max(1,Math.round(len/6.4)),span=len/n;
    for(let i=0;i<n;i++){
      const x=(i+.5)*span,w=Math.min(1.82,span*.48);
      arch(x,base+h*.6,w+.49,h*.316,.078,stone,true);
      arch(x,base+h*.616,w,h*.28,.14,glass,true);
      m.box(x,-.17,base+h*.616,.094,.1,h*.24,cream);
      for(let j=1;j<=3;j++)m.box(x,-.17,base+h*(.616+j*.059),w,.12,.064,cream);
      if(span>4){
        const u=x-span*.42,g=floor(u);
        m.box(u,-.57,g,1.04,1.28,top-g-1.11,stone);
        m.box(u,-.92,g,1.37,1.96,h*.49,stone);
        for(const z of [g+h*.49,top-1.11])m.box(u,-.81,z,1.54,2.31,.31,cream);
      }
    }
    return;
  }
  const fountain=edge>=12&&edge<=16&&id==='osm_way_1120540577';
  const n=Math.max(1,Math.round(len/5.33)),span=len/n;
  m.box(len/2,-.23,base+h*.566,len,.63,.24,cream);
  m.box(len/2,-.17,base+h*.61,len,.46,.58,stone);
  for(let i=0;i<n;i++){
    const x=(i+.5)*span,low=floor(x)+.4;
    arch(x,low,span*.89,h*.498,.073,wood,true);
    arch(x,low,span*.81,h*.465,.12,cream,true);
    for(const side of [-1,1]){
      const u=x+side*span*.194;
      arch(u,low,span*.342,h*.317,.156,shade,true);
      m.box(u-side*span*.174,-.21,low,.11,.24,h*.226,stone);
      const v=x+side*span*.24;
      arch(v,base+h*.66,span*.435,h*.29,.14,shade);
      m.box(v-span*.22,-.23,base+h*.635,.21,.42,h*.246,cream);
      m.box(v-span*.22,-.22,base+h*.85,.35,.47,.21,ivory);
    }
    const r=Math.min(span*.096,h*.05);
    const circle=(r:number,y:number,c:string)=>face(Array.from({length:12},(_,k)=>{
      const a=k*Math.PI/6;
      return point(x+r*Math.cos(a),y,low+h*.344+r*Math.sin(a));
    }),c);
    circle(r,-.19,wood);circle(r*.73,-.22,shade);
    const u=i*span;
    m.box(u,-.27,low-.46,.36,.63,h*.563,stone);
    m.box(u,-.35,low+h*.28,.59,.78,.28,cream);
    if(fountain){
      m.box(u,-.34,low-.46,.38,.77,h*.98,cream);
      m.round(u,-.34,top,.26,.02,.99,stone);
    }
  }
}
