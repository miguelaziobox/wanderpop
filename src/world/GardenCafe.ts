import { Cards, cream, dark, ivory, wood } from './CardModel';
import type { Ground } from './PublicRealm';
import type { Point } from './PaperFootprint';

export const cafeGlass='#35515a';
const red='#b93429',glass=cafeGlass;

function table(m:Cards,shade:boolean){
  m.round(0,0,0,.24,.085,.72,dark);
  m.round(0,0,.72,.56,.56,.09,ivory,10);
  for(const s of [-1,1]){
    const seat=m.at(.92*s,0,0,s*Math.PI/2);
    for(const i of [-1,1])seat.box(i*.19,0,0,.055,.4,.43,wood);
    seat.box(0,0,.42,.51,.51,.07,red);
    seat.box(0,-.22,.47,.51,.065,.48,red);
  }
  if(!shade)return;
  m.round(0,0,.81,.045,.045,2.1,cream);
  const rim=(i:number,z:number):Point=>[1.52*Math.cos(i*Math.PI/4),1.52*Math.sin(i*Math.PI/4),z];
  for(let i=0;i<8;i++){
    const a=rim(i,2.33),b=rim(i+1,2.33);
    m.face([a,b,[0,0,2.93]],i%2?red:'#dd4a31');
    m.face([rim(i,2.21),rim(i+1,2.21),b,a],red);
    m.face([rim(i,2.18),rim(i+1,2.18),rim(i+1,2.21),rim(i,2.21)],cream);
  }
  m.round(0,0,2.91,.083,.045,.1,wood);
}

// Esplanada do Artur, between the pond and the fork in the garden walk.
export function gardenCafe(root:Cards,g:Ground){
  const m=root.at(168,392.6,g(168,392.6)+.36,.28);
  m.box(0,0,-1.05,11.6,6.4,4.18,ivory);
  m.box(0,-5.24,-1.05,10.64,4.12,1.05,wood);
  for(let i=0;i<16;i++)m.box(0,-3.33-i*.256,0,10.68,.243,.055,i%2?cream:'#f1d2a3');
  for(const x of [-3.49,0,3.49])table(m.at(x,-5.58,.055),x!==0);
  for(const side of [-1,1]){
    const end=m.at(5.8*side,0,0,side*Math.PI/2);
    end.face([[-3.2*side,0,3.12],[3.2*side,0,3.12],[-3.2*side,0,4.08]],ivory);
    end.box(0,-.03,.96,5.83,.08,1.78,glass);
    for(let i=-3;i<=3;i++)end.box(i*.97,-.11,.86,.09,.13,1.98,cream);
    for(const z of [.86,2.74])end.box(0,-.1,z,6.08,.22,.11,wood);
    m.box(side*5.25,-5.22,.04,.32,4,.56,ivory);
    for(let i=0;i<8;i++)m.round(side*5.25,-3.52-i*.48,.6,.16,.28,.33,i%2?'#689055':'#859943',6);
  }
  for(let i=-3;i<=3;i++){
    const x=i*1.56,door=i===2,z=door?0:.93;
    m.box(x,-3.24,z,1.49,.085,2.87-z,i===-1?'#293332':glass);
    m.box(x,-3.3,2.46,1.51,.1,.07,cream);
    if(!door)m.box(x,-3.4,.84,1.57,.48,.11,wood);
    else m.box(x+.55,-3.33,.96,.06,.12,.48,wood);
  }
  for(let i=-4;i<4;i++)m.box((i+.5)*1.56,-3.32,0,.12,.24,3.88,ivory);
  m.box(0,-3.34,2.87,11.76,.25,.28,red);
  for(let i=-8;i<=8;i++)m.box(i*.68,-3.91,3.63,.12,1.44,.14,wood);
  for(const i of [-1,1])m.box(i*5.44,-4.47,-.74,.17,.17,4.46,cream);
  // Laminated single-pitch roof with a long canopy over the serving counter.
  const sheet=(x:number,y:number,dz:number):Point=>[x,y,3.67-.15*y+dz];
  for(let i=-6;i<6;i++){
    const x=i*1.04;
    m.face([sheet(x,-4.81,0),sheet(x+1.04,-4.81,0),sheet(x+1.04,3.58,0),sheet(x,3.58,0)],i%2?ivory:'#eee1c8');
    m.face([sheet(x,-4.81,-.2),sheet(x,3.58,-.2),sheet(x+1.04,3.58,-.2),sheet(x+1.04,-4.81,-.2)],wood);
  }
  for(const x of [-6.24,6.24])m.face([sheet(x,-4.81,-.2),sheet(x,3.58,-.2),sheet(x,3.58,0),sheet(x,-4.81,0)],wood);
  for(const y of [-4.81,3.58])m.box(0,y,3.43-.15*y,12.55,.14,.26,red);
  m.box(0,-4.47,3.71,11.9,.18,.43,ivory);
}
