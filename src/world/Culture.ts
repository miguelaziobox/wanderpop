import {Cards,cream,wood} from './CardModel';
import {paperFootprint,type Face,type Rings,type Point,type RoofPlanes} from './PaperFootprint';
import {sign} from './Retail';

export type Culture={culture:'arts'|'hotel'|'wine';front:number;height:number;wall:string;roof:string};
const winery=(height:number,front=-1):Culture=>({culture:'wine',height,front,wall:'#fff6de',roof:'#bb593a'});
// Open rings after StreetLots. The OSM museum perimeter encloses eight separate wings.
export const cultureSites:Record<string,Culture>={
  osm_way_280914516:{culture:'arts',front:5,height:8.6,wall:'#f9ebd2',roof:'#aa5139'},
  osm_way_1120306745:{culture:'hotel',front:12,height:15.8,wall:'#fff5dd',roof:'#c46244'},
  osm_way_500523782:winery(5.4),osm_way_500523783:winery(5.4),osm_way_500523784:winery(6.6),
  osm_way_500523785:winery(5.8),osm_way_500523786:winery(6.2),osm_way_500523787:winery(8.7,0),
  osm_way_500523788:winery(4.5),osm_way_500523789:winery(7.7)
};
const stone='#cdb694',glass='#48606a',iron='#343d3a',red='#913e31';
function arch(m:Cards,r:number,h:number,border:number,color:string,trim:string,round=false){
  const n=round?16:10;
  const pt=(i:number,d:number):Point=>[d*Math.cos(i*Math.PI/10),-.15,h+d*Math.sin(i*Math.PI/10)];
  const end=round?20:n;
  for(let i=0;i<end;i++){
    m.face([[0,-.15,h],pt(i,r),pt(i+1,r)],color);
    m.face([pt(i,r),pt(i,r+border),pt(i+1,r+border),pt(i+1,r)],trim);
  }
  if(round)return;
  m.box(0,-.07,-.2,2*r,.16,h+.2,color);
  for(const s of [-1,1])m.box(s*(r+border/2),-.09,-.22,border,.24,h+.22,trim);
}
function light(m:Cards,u:number,z:number,w:number,h:number,trim:string){
  m.box(u,-.04,z,w+.32,.16,h+.34,trim);
  m.box(u,-.15,z+.16,w,.09,h,glass);
  m.box(u,-.22,z+.16,.065,.05,h,cream);
  m.box(u,-.21,z+h*.72,w,.04,.063,cream);
  m.box(u,-.14,z,w+.44,.39,.14,stone);
}
export function cultureModel(site:Culture,rings:Rings,base:number,top:number,ground:(x:number,y:number)=>number,emit:Face,
  planes?:RoofPlanes,ax=0,ay=0){
  const {culture,wall,roof,front}=site;
  const hotel=culture==='hotel',arts=culture==='arts';
  // Retain the ridge network over the concave wings and the open cloister.
  const ring=rings[0];
  // The ridges are in survey coordinates. Project eaves onto the road-corrected
  // wall line before triangulating, without changing shared source geometry.
  let roofShape=planes;
  if((arts||hotel)&&planes){
    const eaves=planes[0].map(([x,y,z]):Point=>{
      if(z!==0)return [x,y,z];
      let best=Infinity,point:Point=[x,y,z];
      ring.forEach(([a,b],i)=>{
        const [u,v]=ring[(i+1)%ring.length],dx=u-a,dy=v-b;
        const t=Math.max(0,Math.min(1,((x-ax-a)*dx+(y-ay-b)*dy)/(dx*dx+dy*dy||1)));
        const X=ax+a+dx*t,Y=ay+b+dy*t,d=(x-X)**2+(y-Y)**2;
        if(d<best){point=[X,Y,0];best=d}
      });
      return point;
    });
    roofShape=[eaves,planes[1]];
  }
  paperFootprint(rings,base,top,wall,roof,emit,-1,false,roofShape,ax,ay);
  ring.forEach(([x,y],i)=>{
    const [a,b]=ring[(i+1)%ring.length],w=Math.hypot(a-x,b-y);
    if(w<1)return;
    const c=(a-x)/w,s=(b-y)/w,X=(a+x)/2,Y=(b+y)/2;
    const floor=ground(X,Y),h=top-floor,m=new Cards(emit).at(X,Y,floor,Math.atan2(s,c));
    const at=(u:number)=>m.at(u,0,ground(X+c*u,Y+s*u)-floor);
    const main=i===front;
    m.box(0,0,h-.3,w,.48,.32,arts?wood:cream);
    m.box(0,-.035,base-floor,w,.11,floor-base+.61,hotel?stone:arts?iron:'#bba684');
    if(w<4.2)return;
    if(hotel){
      const arcade=i===8||i===9||i===10;
      const n=Math.max(1,Math.round(w/(arcade?5.5:4.7))),bay=w/n;
      m.box(0,-.06,h-.7,w,.35,.17,stone);
      m.box(0,-.04,5.6,w,.24,.21,stone);
      for(let j=0;j<n;j++){
        const u=(j+.5-n/2)*bay;
        light(m,u,h-3.38,1.08,1.86,stone);
        if(main&&Math.abs(u)<4.4)continue;
        light(m,u,h-8.33,1.29,2.38,stone);
        if(arcade){
          const col=at(u),r=bay*.41;
          arch(col,r,2.89,.34,'#564a40',stone);
          col.box(0,-.17,.01,r*1.35,.04,2.82,glass);
          col.box(0,-.21,0,.13,.08,2.9,cream);
          for(const d of [-1,1])col.box(d*(r+.18),-.16,2.68,.64,.44,.28,cream);
        }else light(at(u),0,1.12,1.31,2.45,stone);
      }
      if(main){
        m.box(0,-.07,-.12,8.35,.18,h-4.1,stone);
        arch(m.at(0,-.15,0),2.29,3.55,.56,iron,cream);
        for(const u of [-1,1])m.box(u,-.34,0,1.92,.1,3.42,glass);
        m.box(0,-.21,6.51,8.78,.65,.31,cream);
        sign(m.at(0,-.14,0),{name:'MONTEBELO',band:iron},7.02,7.37,.174);
        light(m.at(0,-.17,0),0,8.63,1.52,2.25,cream);
      }
    }else if(arts){
      if(main){
        // Recessed gallery glazing behind a dark steel rhythm and a folded red A.
        m.box(0,-.065,.16,w*.91,.15,3.82,iron);
        for(let j=-5;j<=5;j++)m.box(j*w*.08,-.16,.33,w*.075,.09,3.41,glass);
        m.box(0,-.2,3.86,w*.94,.47,.23,wood);
        for(const u of [-.406,-.323,.294,.388])light(m,u*w,h-3.51,1.47,2.37,iron);
        for(const d of [-1,1]){
          m.box(d*.88,-.24,.14,1.66,.08,3.54,'#54717a');
          m.box(d*.17,-.3,1.27,.065,.09,1.12,cream);
        }
        sign(m,{name:'ARMAZEM DAS ARTES',band:iron},h-2.65,w*.43,.154);
        // Accent on the gallery sign.
        m.face([[-2.26,-.42,h-1.72],[-2.06,-.42,h-1.72],[-1.88,-.42,h-1.57],[-2.12,-.42,h-1.57]],cream);
        const mark=m.at(-w*.25,-.24,4.76);
        mark.face([[-1.28,0,0],[0,0,3.05],[.45,0,2.2],[-.44,0,0]],red);
        mark.face([[.42,0,2.15],[1.39,0,0],[.5,0,0],[0,0,1.12]],'#e67b43');
      }else if(i===3||i===7||i===0){
        const n=Math.floor(w/4);
        for(let j=0;j<n;j++)light(m,((j+.5)/n-.5)*w,h-3.45,2.12,2.14,iron);
        if(i===3)for(const d of [-1,1])arch(at(d*w*.21),1.79,2.25,.25,'#683832',stone);
      }
    }else{
      const n=Math.floor(w/4.4);
      for(let j=0;j<n;j++){
        const u=((j+.5)/n-.5)*w;
        if(main&&Math.abs(u)<4.3)continue;
        light(m,u,main?2:h-2.44,1.48,1.16,cream);
        for(const d of [-1,1])m.box(u+d*.99,-.13,main?2.12:h-2.32,.42,.14,1.24,red);
      }
      if(main){
        arch(m,2,2.36,.29,'#683832',stone);
        for(let k=-4;k<=4;k++)m.box(k*.43,-.17,.04,.055,.07,2.25,wood);
        sign(m,{name:'MUSEU NACIONAL DO VINHO',band:iron},5.04,w*.83,.192);
        for(const u of [-.32,0,.32])arch(m.at(w*u,0,0),.48,h-1.29,.19,iron,stone,true);
        const jar=at(3.43);
        jar.round(0,-1,-.16,.37,.79,1.17,'#b95638',12);
        jar.round(0,-1,1.01,.79,.38,.76,'#ce7245',12);
        jar.round(0,-1,1.77,.44,.52,.2,'#ac5032',12);
      }
    }
  });
}
