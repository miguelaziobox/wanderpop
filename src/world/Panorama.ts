import type {Cards} from './CardModel';
import type {Ground,XY} from './PublicRealm';
import type {Point} from './PaperFootprint';

// Origin at the middle of the south wall of OSM 280914529.
// u increases from the garden to Continente, v along the main facade.
// Post-2025 interpretation. Do not bake the old 276546403 parking back in.
const angle=Math.atan2(11.5,60),c=Math.cos(angle),s=Math.sin(angle);
export function panoramaPoint(u:number,v:number):XY{
  return [-44.2+c*u-s*v,1035.15+s*u+c*v];
}
export function panoramaLocal(x:number,y:number):XY{
  x+=44.2;y-=1035.15;
  return [c*x+s*y,c*y-s*x];
}
export function oldPanoramaLot(x:number,y:number){
  if(x> -85||x< -175||y<990||y>1090)return false;
  const [u,v]=panoramaLocal(x,y);
  return u>=-117&&u<=-49&&v>=-13&&v<=58;
}
// Two banks facing a central aisle, with links to the existing service
// road on either side of the three small buildings behind the hall.
const decks=[[56,-4,78,70],[63,-17,71,-4],[42,4,56,12],[42,58,56,66]] as const;
export function panoramaDeck(x:number,y:number){
  if(x< -18||x>40||y<1020||y>1125)return false;
  const [u,v]=panoramaLocal(x,y);
  return decks.some(([l,b,r,t])=>u>=l&&u<=r&&v>=b&&v<=t);
}
const bays=Array.from({length:24},(_,i)=>1+i*2.7+(i>=12?3.2:0));
type Car=[number,number,number];
export const panoramaCars:Car[]=[];
for(const [row,u] of [60,74].entries()){
  bays.forEach((v,i)=>{
    if((i*7+row*3)%10<7)panoramaCars.push([...panoramaPoint(u,v),angle+(i%3?0:Math.PI)]);
  });
}
export function panoramaParking(cars:Car[]){
  return [...cars.filter(([x,y])=>!oldPanoramaLot(x,y)),...panoramaCars];
}

export function panoramaGround(world:Cards,ground:Ground){
  const m=world.at(...panoramaPoint(0,0),0,angle);
  const g=(u:number,v:number)=>ground(...panoramaPoint(u,v));
  const stone='#edd9b8',grass='#91ae59',edge='#c9b99a',slate='#635e58';
  // Drape each strip in short sections, below the raised road and footpath deck.
  function strip(l:number,r:number,lo:(x:number)=>number,hi:(x:number)=>number,color:string,z:number){
    const n=Math.ceil((r-l)/2),rows=Math.ceil(Math.max(hi(l)-lo(l),hi(r)-lo(r),hi((l+r)/2)-lo((l+r)/2))/2);
    function point(i:number,j:number):Point{
      const u=l+(r-l)*i/n,v=lo(u)+(hi(u)-lo(u))*j/rows;
      return [u,v,g(u,v)+z];
    }
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++)m.face([point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)],color);
  }
  const rect=(l:number,b:number,r:number,t:number,color:string,z=.085)=>strip(l,r,()=>b,()=>t,color,z);
  for(const [l,b,r,t] of decks)rect(l,b,r,t,'#817c74',.068);
  for(const u of [60,74]){
    for(const v of bays){
      rect(u-2.55,v-1.37,u+2.55,v-1.25,stone,.102);
      rect(u-2.55,v-1.35,u-2.44,v+1.35,stone,.102);
    }
    for(const v of [bays[11],bays[23]])rect(u-2.55,v+1.25,u+2.55,v+1.37,stone,.102);
    for(const v of [-1.9,33.65,68.5]){
      m.box(u,v,g(u,v)-.56,5.1,1.58,.85,edge);
      m.box(u,v,g(u,v)+.29,4.85,1.32,.14,grass);
      for(const dx of [-1.52,0,1.52])m.round(u+dx,v,g(u,v)+.41,.61,.49,.62,'#627e3b',7);
    }
  }
  rect(31.5,1,39,68,stone);
  for(const v of [6,17,28,40,52,63])bed(36,v,v);
  // West forecourt and garden. The central promenade leads straight
  // from the roundabout side to the glazed lobby.
  rect(-119,-21,-65,61,grass);
  strip(-119,-65,()=>61,u=>78+4*Math.sin((u+119)*.075),grass,.085);
  strip(-65,-39,u=>-21-(u+65)*.34,()=>8,grass,.085);
  rect(-39,0,-33,8,grass);
  strip(-39,25,u=>Math.max(-36,-36+(u-13)*.75,-36-(u+20)*.28),()=>-6,grass,.08);
  rect(-119,4,-63,7,stone,.115);
  rect(-119,30.5,-63,38.5,stone,.115);
  const trail=(u:number)=>53+6*Math.sin((u+97)*.092);
  strip(-119,-63,u=>trail(u)-1.9,u=>trail(u)+1.9,edge,.106);
  strip(-119,-63,u=>trail(u)-1.55,u=>trail(u)+1.55,stone,.124);
  const wave=(u:number)=>9.25+5.75*Math.cos((u+45)*.075);
  strip(-87,-45,u=>34.5-wave(u),u=>34.5+wave(u),stone,.116);
  rect(-65,11,-45,58,stone,.099);
  for(const side of [-1,1]){
    for(const d of [0,.9]){
      const line=(u:number)=>34.5+side*(wave(u)-d);
      strip(-87,-45,line,u=>line(u)+.28,slate,.142);
    }
    const v=34.5+side*3.5;
    rect(-119,v,-87,v+.26,slate,.14);
  }
  // Trees, low clipped planting and timber seats along the garden walks.
  function bed(u:number,v:number,i:number){
    const b=m.at(u,v,g(u,v),i*.7);
    b.round(0,0,-.18,1.52,1.52,.41,edge,10);
    b.round(0,0,.23,1.36,1.36,.06,'#875d39',10);
    b.round(0,0,.27,.19,.12,3.8,'#735136',6);
    b.round(0,0,2.3,.57,2.14,2.05,'#567339',7);
    b.round(0,0,4.35,2.14,.36,2.1+i%3*.45,['#79943e','#91a64c','#628843'][i%3],7);
    for(let j=0;j<5;j++){
      const a=j*2.51;
      b.round(Math.cos(a),Math.sin(a),.28,.45,.32,.5,'#557730',5);
    }
  }
  for(const [i,u] of [-113,-103,-89,-79,-71].entries()){
    for(const [j,v] of [-15,12,24,43,69].entries())bed(u,v,i*5+j);
  }
  for(const [i,u] of [-27,-21,-15,-9,7,13,19].entries())bed(u,-14,i);
  for(const [i,u] of [-52,-45].entries())bed(u,-17,i);
  for(const u of [-110,-84,-74,-105,-90]){
    const v=u===-105||u===-90?40:8.8;
    const bench=m.at(u,v,g(u,v));
    for(const x of [-.85,.85])bench.box(x,0,-.15,.12,.58,.68,slate);
    for(let i=0;i<3;i++)bench.box(0,i*.2-.2,.53,2.46,.17,.1,'#97552d');
    bench.box(0,.27,.75,2.46,.12,.37,'#a36337');
  }
  for(let i=0;i<3;i++){
    const pole=m.at(-54,15+i*2.8,g(-54,15+i*2.8),-Math.PI/2);
    pole.round(0,0,0,.093,.065,8.6,slate,6);
    for(let j=0;j<4;j++){
      const x=j*.53,y=.18*Math.sin(j*1.7),d=.18*Math.sin((j+1)*1.7),z=8.36-.06*j;
      const col=i===0?(j<2?'#37674a':'#bc382c'):i===1?'#315880':'#fff7dd';
      const face:Point[]=[[x,y,z-1.32],[x+.53,d,z-1.38],[x+.53,d,z-.06],[x,y,z]];
      pole.face(face,col);
    }
  }
}
