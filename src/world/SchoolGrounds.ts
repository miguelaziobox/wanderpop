import {Cards,cream,wood,ivory,dark} from './CardModel';
import type {Ground} from './PublicRealm';
import type {TerrainGrid} from '@/schemas/citySchema';
import type {Point} from './PaperFootprint';
import type {StreetClearance} from './StreetClearance';

// The first two rectangles are OSM 497484187 and 495217727. The smaller
// D. Pedro I court and southern court are traced from DGT Ortos2018.
export const courts=[
  [145.53,582.27,-.0294,45.68,29.13,'#968c7e'],
  [739.64,360.5,.1756,45.92,30.65,'#64696c'],
  [707.3,314.5,1.746,30.6,22,'#ac9b86'],
  [578,-806,.059,43.6,23.3,'#567577'],
  // EPADRC's 2024 court, approximate fit on the former cleared recreation area.
  [620.3,-702,1.38,40.5,21.5,'#457c87'],
] as const;
function reach(x:number,y:number,[u,v,a,l,w]:typeof courts[number]){
  const c=Math.cos(a),s=Math.sin(a);
  return Math.max(Math.abs((x-u)*c+(y-v)*s)-l/2,Math.abs((y-v)*c-(x-u)*s)-w/2);
}
export function onCourt(x:number,y:number){
  return courts.some(c=>reach(x,y,c)<.7);
}
// Remove the slope introduced by interpolating between sparse 8 m terrain
// samples. Extend the pad one sample past the boundary for bilinear sampling.
export function gradeCourts(grid:TerrainGrid){
  if(grid.cols!==393||grid.rows!==481||grid.stepM!==8)return;
  for(const court of courts){
    const i=Math.round(court[0]/8)+210,j=Math.round(court[1]/8)+220;
    const z=grid.elevationsM[j*grid.cols+i];
    for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++){
      const index=(j+b)*grid.cols+i+a;
      const x=(i+a-210)*8,y=(j+b-220)*8;
      const distance=reach(x,y,court);
      if(distance>=15||courts.some(other=>other!==court&&reach(x,y,other)<distance))continue;
      const t=Math.max(0,(distance-8)/7);
      grid.elevationsM[index]=z+(grid.elevationsM[index]-z)*t;
    }
  }
}

function games(m:Cards,l:number,w:number,surface:string){
  const half=Math.min(19.8,l*.5-2),side=Math.min(10,w*.5-1.6);
  const gold='#efb75c',steel='#3b625e';
  m.box(0,0,-.8,l,w,.8,wood);
  m.box(0,0,0,l-.27,w-.27,.135,surface);
  m.box(0,0,.135,2*half,2*side,.026,surface==='#567577'?'#466668':surface==='#457c87'?'#528a95':'#777774');
  const line=(x:number,y:number,u:number,v:number,color=ivory)=>{
    const z=color===ivory?.188:.178;
    m.face([[x-u/2,y-v/2,z],[x+u/2,y-v/2,z],[x+u/2,y+v/2,z],[x-u/2,y+v/2,z]],color);
  };
  function arc(x:number,r:number,a:number,b:number,color:string){
    const p=(i:number,d:number):Point=>[x+d*Math.cos(i),d*Math.sin(i),color===ivory?.19:.181];
    for(let j=0;j<28;j++){
      const u=a+(b-a)*j/28,v=a+(b-a)*(j+1)/28;
      m.face([p(u,r),p(u,r+.13),p(v,r+.13),p(v,r)],color);
    }
  }
  arc(0,3,0,Math.PI*2,ivory);
  line(0,0,.145,2*side);
  for(const s of [-1,1]){
    line(s*half,0,.17,side*2);
    line(0,s*side,half*2,.17);
    const goal=m.at(half*s,0,.19,s<0?Math.PI:0);
    for(const dir of [-1,1]){
      goal.box(0,dir*1.52,0,.12,.12,2.1,ivory);
      goal.box(.91,dir*1.52,0,.085,.085,2.1,cream);
      for(let j=0;j<4;j++)goal.box(0,dir*1.52,.08+j*.51,.135,.135,.235,'#b34c37');
      line((half-2.6)*s,dir*5.7,5.2,.135);
      line((half-2.9)*s,dir*2.35,5.8,.135,gold);
    }
    line((half-5.2)*s,0,.14,11.55);
    line((half-5.8)*s,0,.16,4.7,gold);
    arc((half-5.8)*s,1.72,0,Math.PI*2,gold);
    arc((half-1.2)*s,6.6,s>0?Math.PI*.5:-Math.PI*.5,s>0?Math.PI*1.5:Math.PI*.5,gold);
    goal.box(0,0,2.04,.14,3.18,.13,ivory);
    for(let j=-5;j<=5;j++)goal.box(.91,j*.3,0,.03,.03,2.08,cream);
    for(let j=1;j<=6;j++)goal.box(.91,0,.33*j,.04,3.12,.032,cream);
    goal.box(1.37,0,0,.14,.15,3.54,steel);
    goal.box(.27,0,3.37,2.3,.135,.12,steel);
    goal.box(-.92,0,2.87,.11,1.82,1.18,ivory);
    goal.round(-1.22,0,2.89,.16,.28,.15,'#bb573b');
    for(let j=-4;j<=4;j++)m.box((l/2-.23)*s,j*(w-.47)/8,.1,.11,.13,4.76,steel);
    for(let j=0;j<10;j++)m.box((l/2-.23)*s,0,.54+j*.47,.043,w-.46,.041,steel);
    for(let j=-5;j<=5;j++)m.box(j*(l-.46)/10,(w/2-.23)*s,.08,.105,.12,2.64,steel);
    for(let j=0;j<5;j++)m.box(0,(w/2-.23)*s,.63+j*.5,l-.46,.052,.045,steel);
    for(const dir of [-1,1]){
      const light=m.at(s*(l/2-.31),dir*(w/2-.32),.14);
      light.round(0,0,0,.12,.085,8.4,dark);
      light.box(0,0,8.24,.39,1.26,.62,steel);
      light.box(-s*.2,0,8.32,.08,1.11,.45,ivory);
    }
  }
}
export function schoolGrounds(root:Cards,g:Ground,clearance:StreetClearance){
  for(const [x,y,a,l,w,color] of courts)games(root.at(x,y,g(x,y)+.18,a),l,w,color);
  // Short, terrain-following paths between teaching blocks and courts.
  for(const [x,y,u,v,r] of [
    [228,617,242,607,1.8],[242,607,247,591,1.25],[248,591,274,600,1.25],
    [231,638,251,645,1.2],[207,655,202,653,1.45],
    [81,631,168,629,1.9],[132,630,131,597,1.6],[112,600,173,599,1.85],
    [692,269,720,274,1.4],[712,262,705,298,1.3],[725,287,742,308,1.65],
    [713,332,764,341,1.85],[745,261,741,305,1.35],[717,290,766,299,1.7],
    [480,-23,512,-9,1.7],[517,-44,536,-35,1.6],[534,-35,524,-4,1.65],
    [552,-822,609,-818,1.45],[577,-818,577,-831,1.25],[608,-818,608,-830,1.6],
    [628,-724,638,-725,1.48],[636,-725,647,-724,1.52],
  ]){
    const dx=u-x,dy=v-y,l=Math.hypot(dx,dy),n=Math.ceil(l/1.5);
    const point=(i:number,s:number):Point=>{
      const a=x+dx*i/n-s*r*dy/l,b=y+dy*i/n+s*r*dx/l;
      return [a,b,g(a,b)+.16];
    };
    for(let i=0;i<n;i++){
      const [a,b]=point(i,0);
      if(!clearance.clear(a,b,.36)||onCourt(a,b))continue;
      root.face([point(i,1),point(i,-1),point(i+1,-1),point(i+1,1)],i%3?cream:'#f6dfbf');
    }
  }
  for(const [x,y] of [[228,610],[232,604],[234,598],[242,587],[282,601],[290,605],[197,646],
    [91,599],[90,619],[116,616],[172,601],[168,616],[149,654],[154,655],[160,656],
    [683,291],[695,284],[738,285],[744,286],[749,288],[754,289],[757,282],[769,336],
    [763,213],[769,216],[778,219],[784,221],[790,224],[796,224],[802,222],
    [493,-21],[500,-18],[523,-52],[531,-49],[537,-46],[533,9],[538,11],
    [542,-790],[546,-798],[548,-806],[615,-788],[619,-793],[620,-804],[621,-812]]){
    if(!clearance.clear(x,y,.76)||onCourt(x,y))continue;
    const m=root.at(x,y,g(x,y),x+y),h=1.96+.48*Math.sin(x);
    m.round(0,0,-.27,.23,.17,h+.7,dark,6);
    for(let j=0;j<3;j++){
      const crown=m.at(.73*Math.cos(j*2.1),.73*Math.sin(j*2.1),h+j*.35);
      crown.round(0,0,-.38,.35,1.79,1.8,'#74864d',7);
      crown.round(0,0,1.42,1.79,.29,1.91,j%2?'#9ca855':'#829449',7);
    }
  }
  // Covered circulation linking the five classroom blocks at Frei Estêvão.
  for(const [x,y,u,v] of [[74,648,117,647],[79,648,79,632],[79,632,171,630],[111,647,111,631],[135,631,135,616],[135,616,142,616]]){
    const len=Math.hypot(u-x,v-y),n=Math.ceil(len/5.5);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,X=x+(u-x)*t,Y=y+(v-y)*t;
      const m=root.at(X,Y,g(X,Y),Math.atan2(v-y,u-x));
      for(const s of [-1,1])m.box(0,s*1.35,-1,.16,.17,4.3,wood);
      m.box(0,0,3.23,len/n+.05,3.39,.17,cream);
      m.box(0,0,3.4,len/n+.05,3.48,.085,ivory);
    }
  }
}
