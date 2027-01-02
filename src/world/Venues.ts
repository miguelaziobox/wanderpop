import {Cards,cream,ivory} from './CardModel';
import {capTravel} from './Plywood';
import {paperFootprint,type Face,type Rings} from './PaperFootprint';
import {cultureModel,cultureSites,type Culture} from './Culture';
import {sign} from './Retail';

type Venue={kind:'cinema'|'panorama'|'hospital'|'health';height:number;wall:string;roof:string;front:number};
// Indices refer to the open, counterclockwise rings after street setbacks.
export const venues:Record<string,Venue|Culture>={
  ...cultureSites,
  osm_way_509684682:{kind:'hospital',height:9.28,wall:'#f4d18c',roof:'#c46244',front:3},
  osm_way_278570740:{kind:'health',height:7.3,wall:'#fff4db',roof:'#c9bdab',front:2},
  osm_way_276655840:{kind:'cinema',height:10.4,wall:'#f4dfbb',roof:'#bda789',front:0},
  osm_way_280914529:{kind:'panorama',height:11.2,wall:'#aa573d',roof:'#afaaa3',front:4}
};
const glass='#48606a',dark='#343d3a',blue='#464f74';
function panel(m:Cards,x:number,z:number,w:number,h:number){
  m.box(x,-.06,z,w+.22,.15,h+.21,ivory);
  m.box(x,-.16,z+.11,w,.09,h,glass);
  m.box(x,-.22,z+.11,.065,.045,h,cream);
  m.box(x,-.22,z+h*.7,w,.045,.065,cream);
}
export function venueModel(site:Venue|Culture,rings:Rings,base:number,top:number,ground:(x:number,y:number)=>number,emit:Face,
  planes?:import('./PaperFootprint').RoofPlanes,ax=0,ay=0){
  if('culture' in site)return cultureModel(site,rings,base,top,ground,emit,planes,ax,ay);
  const {kind,wall,roof,front}=site;
  const hospital=kind==='hospital',health=kind==='health',cinema=kind==='cinema';
  paperFootprint(rings,base,top,wall,roof,emit,-1,false,undefined,0,0,false,undefined,
    hospital?{form:'gable',style:0,trim:cream,slope:.24}:undefined);
  const ring=rings[0];
  ring.forEach(([x,y],i)=>{
    const [a,b]=ring[(i+1)%ring.length],w=Math.hypot(a-x,b-y);
    if(w<.5)return;
    const floor=ground((x+a)/2,(y+b)/2),h=top-floor;
    const m=new Cards(emit).at((x+a)/2,(y+b)/2,floor,Math.atan2(b-y,a-x));
    m.part(capTravel).box(0,.05,h-.23,w,.35,.32,hospital?cream:roof);
    m.box(0,-.04,base-floor,w,.09,floor-base+.48,'#b29d80');
    if(hospital||health){
      m.box(0,-.07,h*.48,w,.14,health?1.12:.17,health?blue:cream);
      const n=Math.floor(w/(health?3.05:3.5));
      for(let j=0;j<n;j++){
        const u=((j+.5)/n-.5)*w;
        if(i===front&&Math.abs(u)<3.15)continue;
        panel(m,u,h-(health?2.36:3.46),health?1.95:1.28,health?1.36:2.16);
        panel(m,u,health?1.6:.83,health?2:1.36,health?.81:2.34);
        if(health)m.box(u,-.24,h-1.42,2,.07,.5,'#ddd7c8');
      }
      if(i!==front)return;
      m.box(0,-.1,-.28,5.6,.18,h+.53,hospital?'#ecc67d':ivory);
      m.box(0,-.22,-.12,3,.12,3.35,dark);
      for(const side of [-1,1])m.box(.72*side,-.3,.04,1.31,.06,2.88,glass);
      if(hospital){
        for(let j=0;j<16;j++){
          const arc=(k:number,r:number):[number,number,number]=>[Math.cos(k*Math.PI/16)*r,-.32,3.2+r*Math.sin(k*Math.PI/16)];
          m.face([arc(j,0),arc(j,1.5),arc(j+1,1.5)],glass);
          m.face([arc(j,1.5),arc(j,1.74),arc(j+1,1.74),arc(j+1,1.5)],cream);
        }
        sign(m,{name:'HOSPITAL',band:dark},5.28,5);
        for(const u of [-1.6,1.6])m.box(u,-.23,-.12,.24,.21,3.37,cream);
      }else{
        m.box(0,-.23,3.23,5.8,.46,.24,blue);
        sign(m,{name:'USF',band:blue},3.52,4);
      }
    }else if(cinema){
      if(i===3){
        const fly=m.part(capTravel);
        fly.box(0,5.6,h,w,11.2,4.6,wall);
        fly.box(0,5.6,h+4.6,w+.2,11.4,.22,roof);
        for(const u of [-.3,-.1,.1,.3]){
          m.box(u*w,-.08,5.9,1.14,.18,h-4,'#814331');
          fly.box(u*w,-.08,h+2.55,.56,.18,.46,dark);
        }
      }
      if(i===6||i===11||i===15){
        const n=i===6?6:3;
        for(let k=0;k<n;k++)panel(m,((k+.5)/n-.5)*w*.85,3.8,w*.41/n,4.6);
      }
      if(i===front){
        // Three timber portals facing Rua Afonso de Albuquerque.
        m.box(0,-.07,.6,w*.94,.18,h-1.6,ivory);
        for(const u of [-.29,0,.29]){
          const t=m.at(u*w,0,0);
          t.box(0,-.19,.51,3.86,.19,4.05,'#683832');
          t.box(0,-.31,.84,3.52,.11,3.52,dark);
          for(const j of [-1,0,1])t.box(j*1.1,-.38,.68,.18,.11,3.8,'#87422e');
          t.box(0,-.29,4.55,4.45,.58,.22,cream);
          panel(t,0,h-3.1,3.74,1.44);
          for(const side of [-1,1])t.box(side*2.7,-.15,.62,.64,.26,h-1.62,wall);
        }
        sign(m,{name:'CINE TEATRO',band:'#824e38'},5.32,6,.13);
        for(let j=0;j<4;j++){
          const depth=(4-j)*.46;
          m.box(0,-depth/2,-.55,w*.89,depth,.55+.16*(j+1),cream);
        }
      }
    }else{
      // Rust-coloured folded screen, with a glazed lobby below the name.
      const lobby=i===front;
      if(w>12)for(let k=1;k<w-1;k+=1.35){
        m.box(k-w/2,-.08,lobby?4.7:.6,.11,.14,h-(lobby?5:1),'#ce7752');
      }
      if(lobby){
        m.box(0,-.1,-.2,w*.78,.21,4.9,glass);
        for(let j=-10;j<=10;j++)m.box(j*w*.039,-.2,-.2,.12,.18,4.9,dark);
        m.box(0,-.22,4.43,w*.81,.48,.29,'#844232');
      }
      if(i===front){
        sign(m,{name:'PANORAMA',band:'#92432e'},5.57,w,.54);
      }
      // Skylights follow the long axis of the hall, independent of the entrance.
      if(i===7){
        const lid=m.part(capTravel);
        for(let j=1;j<=6;j++){
          lid.box(0,j*9,h,47,1.84,.31,dark);
          lid.box(0,j*9,h+.31,46.6,1.65,.09,'#718a8d');
        }
      }
    }
  });
}
