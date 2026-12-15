import {Cards,cream,wood,ivory,dark} from './CardModel';
import type {Face,Point} from './PaperFootprint';

const glass='#496271',red='#bc6953',tile='#c46244',ash='#e5c597',ink='#55473c';
export const marketId='osm_way_276655844',courtId='osm_relation_17309086';
const alphabet:Record<string,string>={
  A:'618 35',C:'2068',D:'601586',E:'2068 35',I:'02 17 68',J:'02 1763',
  L:'068',M:'60428',N:'6082',O:'02860',P:'60253',R:'60253 48',S:'203586',V:'072',T:'02 17',U:'0682',
};
// Small built-up letters, in the same vertex batch as the portico.
function title(m:Cards,txt:string,x:number,z:number,scale:number){
  const pt=(i:number,j:number):Point=>[x+(i-txt.length/2+.5+(j%3-1)*.33)*scale,-.12,z+(1-Math.floor(j/3))*.5*scale];
  [...txt].forEach((ch,i)=>{
    for(const run of (alphabet[ch]??'').split(' '))for(let k=1;k<run.length;k++){
      const a=pt(i,+run[k-1]),b=pt(i,+run[k]);
      const dx=b[0]-a[0],dz=b[2]-a[2],t=scale*.061/Math.hypot(dx,dz);
      const offset=(p:Point,s:number):Point=>[p[0]+s*t*dz,p[1],p[2]-s*t*dx];
      m.face([offset(a,-1),offset(a,1),offset(b,1),offset(b,-1)],ink);
    }
  });
}
function hip(m:Cards,w:number,d:number,z:number,h:number){
  m=m.part([0,0,6,.31]);
  const x=w/2+.46,y=d/2+.46;
  const u=Math.max(0,x-y),v=Math.max(0,y-x);
  for(const s of [-1,1]){
    const a:Point=[s*x,-y,z],b:Point=[s*x,y,z],c:Point=[-s*x,s*y,z];
    const end:Point=[s*u,s*v,z+h];
    const up=(p:Point[])=>{
      const [a,b,c]=p;
      m.face((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0])?p.reverse():p,tile);
    };
    up(v?[a,b,[0,v,z+h],[0,-v,z+h]]:[a,b,end]);
    up(u?[[x,s*y,z],[-x,s*y,z],[-u,0,z+h],[u,0,z+h]]:[c,[s*x,s*y,z],end]);
  }
  m.box(0,0,z-.28,w+.85,d+.85,.29,cream);
}

function court(m:Cards){
  // Origin at the south-west corner of the OSM multipolygon. Leave its courtyard open.
  for(const [x,y,w,d,h] of [[8.1,29,16.2,58,9.7],[27.8,5.75,23.2,11.5,7.63],
    [31,17.4,5.6,11.8,6.65],[27.7,28.8,23,9.4,7.59],[19.65,37.9,6.9,8.8,4.2]]){
    const wing=m.at(x,y,0);
    wing.box(0,0,-2.1,w,d,h+2.1,'#d58b78');
    wing.box(0,0,-1.7,w+.19,d+.19,2.52,ash);
    hip(wing,w,d,h,Math.min(w,d)*.174);
  }
  const front=m.at(0,29,0,-Math.PI/2);
  const bay=(f:Cards,x:number,z:number,w:number,h:number)=>{
    f.box(x,-.081,z,w+.28,.19,h+.24,ash);
    f.box(x,-.19,z+.12,w,.09,h,glass);
    f.box(x,-.25,z+.12,.097,.07,h,cream);
    f.box(x,-.28,z,w+.38,.38,.14,cream);
  };
  for(const s of [-1,1]){
    for(let i=0;i<5;i++)for(const z of [1.32,5.94])bay(front,s*(15.44+i*2.88),z,2.33,1.98);
    front.box(s*21.59,-.34,4.04,14.73,.3,1.69,red);
    front.box(s*13.12,-.72,.05,2.3,1.48,10.64,red);
    front.box(s*13.12,-1.52,1.32,1.79,.15,9.42,ash);
    // Bronze relief figures flanking the portico.
    front.round(s*13.12,-1.8,3.98,.49,.32,3.7,'#476356');
    front.round(s*13.12,-1.8,7.68,.3,.28,.59,dark);
    front.box(s*13.12,-1.79,6.75,1.36,.41,.42,'#476356');
    front.box(s*10.91,-3.3,-1,1.08,6.5,2.4,ash);
    front.box(s*10.91,-3.3,1.4,1.23,6.5,.18,cream);
  }
  for(let i=0;i<7;i++){
    const x=(i-3)*3.31;
    bay(front,x,5.25,2.53,3.39);
    front.box(x,-.15,1.06,2.12,.33,3.49,i===3?dark:glass);
    front.box(x,-.37,1.08,.14,.12,3.53,wood);
    for(let k=-4;k<=4;k++)front.box(x+k*.31,-1.49,5.21,.05,.07,1.1,ink);
    front.box(x,-1.49,6.3,3.36,.09,.1,ink);
  }
  for(let i=0;i<8;i++)front.box((i-3.5)*3.31,-.85,.88,.46,1.92,8.67,cream);
  front.box(0,-.8,4.67,23.6,1.54,.6,ash);
  front.box(0,-.84,9.15,23.7,1.98,1.69,ivory);
  title(front.at(0,-1.86,0),'IVSTITIA',0,10,.89);
  for(let i=0;i<7;i++)front.box(0,-3.14+i*.34,-.6,20.72,6.45-i*.68,.76+i*.153,i%2?ash:cream);
  for(const side of [m.at(16.2,0,0),m.at(39.4,0,0,Math.PI/2),m.at(39.2,22.1,0,Math.PI/2),m.at(39.2,33.5,0,Math.PI)]){
    for(let i=0;i<3;i++)for(const z of [1.22,4.83])bay(side,2+i*3.58,z,1.86,1.58);
  }
  for(const side of [m.at(0,0,0),m.at(16.2,58,0,Math.PI)])
    for(let i=0;i<4;i++)for(const z of [1.59,6])bay(side,2.5+i*3.67,z,1.97,1.83);
}

function vault(m:Cards,w:number,d:number,z:number,h:number){
  const at=(i:number,y:number,dz=0):Point=>[w*(i/16-.5),y,z+h*(1-(i/8-1)**2)+dz];
  for(let i=0;i<16;i++){
    m.face([at(i,0),at(i+1,0),at(i+1,d),at(i,d)],i%4?ivory:cream);
    m.face([at(i,0,-.28),at(i+1,0,-.28),at(i+1,0),at(i,0)],wood);
    m.face([at(i,d),at(i+1,d),at(i+1,d,-.28),at(i,d,-.28)],wood);
    m.face([at(i,0,-.28),at(i,d,-.28),at(i+1,d,-.28),at(i+1,0,-.28)],cream);
  }
}
function market(m:Cards){
  // Low perimeter wings around the taller parallel roof shells.
  m.box(42,34,-1.7,60,45,7.81,cream);
  for(const [x,w] of [[24,24],[41,10],[59,26]])vault(m.part([(x-41)*.14,0,6,.21+x*.002]).at(x,11.7,0),w,44.6,6.15,2.51);
  for(const [y,x,w] of [[6,39.95,64.9],[62,36.25,72.5]]){
    m.box(x,y,-1.71,w,12,8.14,ivory);
    m.box(x,y,6.43,w+.6,12.67,.29,cream);
    m.box(x,y,6.72,w+.77,12.86,.11,ivory);
  }
  const south=m.at(7.5,0,0);
  const north=m.at(72.5,68,0,Math.PI);
  const east=m.at(72.5,0,0,Math.PI/2);
  for(const [side,len] of [[south,64.9],[north,72.5],[east,68]] as const){
    side.box(len/2,-.12,3.39,len,.46,2.71,ash);
    side.box(len/2,-.4,3.33,len,.48,.42,red);
    side.box(len/2,-.49,6.02,len,.64,.27,red);
    for(let i=0;i<len-1;i+=1.17)side.box(i+.46,-.44,3.75,.97,.18,2.19,ivory);
    const n=Math.floor(len/4.7);
    for(let i=0;i<n;i++){
      const w=len/n,x=(i+.5)*w;
      side.box(x,-.12,-.3,w-.5,.29,3.23,i%4?glass:'#9b6352');
      side.box(x,-.28,2.17,w-.48,.16,.13,wood);
      side.box(x,-.38,-.6,.105,.17,2.73,cream);
      side.box(i*w,-.19,-1,.37,.57,4.41,cream);
    }
  }
  const west=m.at(0,68,0,-Math.PI/2);
  west.box(10.5,6,-1.6,21,12,8.53,ivory);
  west.box(14.55,3.8,6.89,13.43,8.35,1.08,cream);
  for(const x of [11,18])west.round(x,.32,7.96,.053,.05,4.3,dark);
  west.box(51.5,6,-1.55,14.4,12,8.5,ash);
  west.box(32.65,9,-1.57,23.3,6,7.48,cream);
  for(let k=0;k<3;k++){
    const x=21+(k+.5)*7.75;
    vault(west.at(x,-.67,0),7.75,7.4,6.14,1.32);
    west.box(x,1.34,.73,7.58,.29,5.46,glass);
    for(let i=-9;i<=9;i++)west.box(x+i*.38,1.12,.75,.085,.14,5.43,wood);
    west.box(x,1.06,4.87,7.56,.14,.13,cream);
  }
  for(let k=0;k<=3;k++)west.round(21+k*7.75,-.08,.98,.2,.29,5.3,cream);
  for(let i=0;i<6;i++)west.box(32.64,1.69+i*.31,-.59,23.66,9-i*.62,.81+.159*i,i%2?cream:ash);
  for(let j=0;j<7;j++)for(let i=0;i<12;i++)
    west.box(45+i*1.12,-.12,j*.96,1.09,.24,.93,(i+j*3)%4?wood:ash);
  west.box(14.55,-.27,5.92,13.4,.74,.31,red);
  title(west.at(0,-.42,0),'MERCADO MUNICIPAL',14.46,7.39,.69);
  // A small paper mosaic in place of the ceramic panel.
  const colours=['#477c76','#c0603b','#edbd63','#81534b','#638b83','#e5ac75'];
  for(let j=0;j<8;j++)for(let i=0;i<19;i++){
    const k=Math.floor(3+1.6*Math.sin(i*.65)+1.2*Math.cos(j*.88+i*.51));
    west.box(10.23+i*.45,-.08,1.44+j*.442,.455,.14,.446,colours[k]);
  }
  const corner=m.at(0,9.3,0,-1.12);
  corner.box(3.43,3.63,-1.7,6.85,7.25,8.12,ivory);
  const bevel=m.at(2.8,3.3,0,-.604);
  bevel.box(2.91,3.6,-1.7,5.86,7.19,8.12,ivory);
}
export function civicModel(id:string,ax:number,ay:number,ground:(x:number,y:number)=>number,face:Face){
  const cards=new Cards(face);
  if(id===marketId)market(cards.at(96.35-ax,252.34-ay,ground(84,286),.308));
  if(id===courtId)court(cards.at(346.24-ax,387.81-ay,ground(337,415),.318));
}
