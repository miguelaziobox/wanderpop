import {Cards,wood,dark,cream,ivory} from './CardModel';
import type {Ground} from './PublicRealm';
import type {Point} from './PaperFootprint';
import {StreetClearance} from './StreetClearance';
import {gardenCafe} from './GardenCafe';

const leaf='#698349',pine='#406047',lime='#9ca855',clay='#bc6645',pool='#549397';
const tau=2*Math.PI;
function tuft(m:Cards,r:number,colour:string){
  m.round(0,0,-.12,r*.8,r,r*.49+.12,colour,7);
  m.round(0,0,r*.49,r,r*.54,r*.52,colour,7);
}
function planter(m:Cards,r:number){
  m.round(0,0,-.47,r,r,.73,wood,12);
  m.round(0,0,.26,r+.05,r+.05,.14,cream,12);
  m.round(0,0,.4,r*.96,r*.92,.17,leaf,12);
  for(let i=0;i<13;i++){
    const a=2.4*i,d=.21*r*Math.sqrt(i);
    m.round(d*Math.cos(a),d*Math.sin(a),.54,.12,.17,.22+.06*Math.sin(i),[ivory,clay,'#f9ba49'][i%3],5);
  }
}
function poolJet(m:Cards,r:number){
  m.round(0,0,-.69,r,r,1.22,wood,32);
  m.round(0,0,.53,r+.14,r+.14,.21,cream,32);
  m.round(0,0,.74,r-.24,r-.24,.014,pool,32);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    m.at((r-.13)*Math.cos(a),(r-.13)*Math.sin(a),.74,a).box(0,0,0,.27,.11,.05,wood);
  }
  // Bent strips of pale paper resting on a turquoise disc.
  for(let i=0;i<12;i++){
    const paper=m.at(0,0,.76,i*tau/12);
    const point=(t:number,s:number):Point=>[r*(.15+t*.63),.054*s,4*t*(1-t)*r*.35];
    for(let k=0;k<8;k++)paper.face([point(k/8,-1),point(k/8,1),point((k+1)/8,1),point((k+1)/8,-1)],i%2?'#b4d7cf':ivory);
  }
  m.round(0,0,.75,r*.19,.22,r*.52,'#93c4bf');
  m.round(0,0,.75+r*.52,.24,.055,r*.35,ivory);
}
function swing(m:Cards){
  for(const s of [-1,1]){
    for(const dir of [-1,1]){
      const x=2.51*s;
      m.face([[x-.11,dir*1.6,-.4],[x+.11,dir*1.6,-.4],[x+.11,0,3.54],[x-.11,0,3.54]],wood);
      m.face([[x,dir*1.5,-.4],[x,dir*1.73,-.4],[x,.13*dir,3.54],[x,-.1*dir,3.54]],clay);
      m.box(s*1.13+dir*.52,0,.64,.041,.046,2.88,dark);
    }
    m.box(s*1.13,0,.56,1.22,.58,.13,s===1?pool:clay);
  }
  m.box(0,0,3.46,5.55,.29,.26,wood);
}
export function gardenDetails(root:Cards,g:Ground,clearance=new StreetClearance()){
  gardenCafe(root,g);
  const at=(x:number,y:number,a=0)=>root.at(x,y,g(x,y),a);
  // Raised circular beds follow the ground at the rim, including on the hillside.
  function island(x:number,y:number,r:number,col:string){
    const z=g(x,y)+.49;
    const point=(i:number,d:number,h:number):Point=>{
      const a=i*tau/40,u=x+d*Math.cos(a),v=y+d*Math.sin(a);
      return [u,v,g(u,v)+h];
    };
    for(let i=0;i<40;i++){
      const a=point(i,r,.31),b=point(i+1,r,.31);
      const c=point(i+1,r-.48,.31),d=point(i,r-.48,.31);
      root.face([a,b,c,d],i%2?ivory:cream);
      root.face([point(i,r,-.31),point(i+1,r,-.31),b,a],wood);
      root.face([[x,y,z],d,c],col);
    }
  }
  island(180.6,43,13.3,leaf);
  island(197.2,368.5,13.8,'#9baf62');
  island(441.6,-482.6,11.24,leaf);
  island(473.7,183,7.63,'#ac8a65');
  for(const [x,y,r] of [[473.7,183,5.47],[244.1,342,4.24]])poolJet(at(x,y),r);
  const marker=at(197.2,368.5,.27);
  marker.round(0,0,.16,10.36,10.3,.51,clay,36);
  marker.box(0,0,.63,2.32,2.32,.42,wood);
  marker.box(0,0,1.05,1.23,1.18,13.65,ivory);
  for(let i=0;i<11;i++)marker.box(0,0,1.13+i*1.24,1.25,1.21,.044,wood);
  marker.box(0,0,14.7,1.25,1.2,.19,dark);
  for(let i=0;i<21;i++){
    const a=i*tau/21;
    const x=180.6+10.7*Math.cos(a),y=43+10.7*Math.sin(a);
    tuft(at(x,y).at(0,0,.29),1.12,[pine,leaf,lime][i%3]);
    if(i%3===0)planter(at(197.2+11.78*Math.cos(a),368.5+11.78*Math.sin(a)),.94);
  }
  for(const [x,y,h] of [[176,44,7.3],[184,40,9.3],[181,49,6.6]]){
    const m=at(x,y);
    m.round(0,0,.17,.41,.24,h*.64,wood);
    for(let i=0;i<5;i++){
      const a=i*tau/5;
      const crown=m.at(1.54*Math.cos(a),1.54*Math.sin(a),h*.51+i*.21,a);
      crown.round(0,0,-.8,.29,2.24,1.9,i%2?leaf:pine,7);
      crown.round(0,0,1.1,2.24,.39,h*.33,i%2?lime:leaf,7);
    }
  }
  // Garden walks, vine-covered pergolas, flower pots and play frames.
  for(const [x,y,a,count] of [[245,356,.32,4],[261,338,1.89,3],[-31,257,1.92,4]]){
    for(let j=0;j<count;j++){
      const u=x+2.55*j*Math.cos(a),v=y+2.55*j*Math.sin(a);
      if([-1.6,1.6].some(d=>!clearance.clear(u-d*Math.sin(a),v+d*Math.cos(a),.24)))continue;
      const arch=at(u,v,a);
      for(const side of [-1,1]){
        arch.box(0,side*1.6,-.72,.27,.28,3.98,cream);
        arch.box(0,side*1.6,2.98,.44,.46,.24,wood);
        arch.box(0,side*1.6,3.2,2.65,.18,.24,wood);
      }
      for(let k=-1;k<=1;k++)arch.box(k*.8,0,3.42,.14,4.32,.16,cream);
      tuft(arch.at(0,1.61,3.48),.82,j%2?pine:leaf);
    }
  }
  for(const [x,y,a,n] of [[139,61,1.97,7],[156,76,.45,4],[239,326,.31,5],
    [-44,241,1.9,5],[-152,-103,-.73,5],[122,473,-.42,5],[64,465,.74,4]]){
    for(let i=0;i<n;i++){
      const u=x+i*2.85*Math.cos(a),v=y+i*2.85*Math.sin(a);
      if(clearance.clear(u,v,1.12))planter(at(u,v),1.06);
    }
  }
  for(const [x,y] of [[124,433],[628,-286]]){
    swing(at(x,y,.23));
    const deck=at(x+7,y-1,.35);
    for(const u of [-1,1])for(const v of [-1,1])deck.box(u,v,-.71,.19,.19,4.08,wood);
    deck.box(0,0,1.71,2.4,2.4,.22,cream);
    deck.round(0,0,3.33,2.29,.17,1.53,clay,4);
    for(let i=0;i<5;i++)deck.box(-1.22,0,.39+i*.33,.26,1.35,.15,wood);
    deck.face([[1,-.58,1.93],[4.4,-.58,.33],[4.4,.58,.33],[1,.58,1.93]],pool);
  }
}
