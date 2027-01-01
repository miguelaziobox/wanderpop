import {Cards,cream} from './CardModel';
import {blocks,gafa} from './MarketDistrict';
import {pedroLots,pedroDetails} from './PedroQuarter';
import type {Face,Rings} from './PaperFootprint';
import {capTravel} from './Plywood';
import {rowDetails} from './RowDetails';

type Ground=(x:number,y:number)=>number;
const charcoal='#343d3a',ivory='#fff6df',glass='#496271';

// Two continuous commercial fascias turn the corner. Above them the white
// piers frame dark balcony stacks, with narrow shuttered openings in between.
function gallery(m:Cards,w:number,h:number,side:boolean){
  const bays=side?8:7,step=w/bays;
  for(const z of [2.4,5.86])m.box(0,-.09,z,w,.18,.77,charcoal);
  for(let i=0;i<bays;i++){
    const x=(i+.5)*step-w/2;
    if(side||Math.abs(x)>9){
      m.box(x,-.06,-.2,step-.23,.16,2.6,glass);
      m.box(x,-.17,0,.085,.09,2.4,cream);
    }
    const balcony=i===1||i===bays-2||side&&i===4;
    const pane=side||i!==3;
    if(side)m.box(x,-.055,3.2,step-.29,.16,2.65,'#54717a');
    else if(i===2||i===4)m.box(x,-.08,3.37,step*.39,.18,2.43,glass);
    if(balcony)m.box(x,-.07,6.6,step-.32,.18,h-6.64,'#594e4b');
    for(let j=0;j<6&&pane;j++){
      const z=6.6+(h-6.6)/6*j;
      if(balcony){
        m.box(x,-.16,z+.15,step*.65,.1,2.27,glass);
        m.box(x,-.22,z+.18,.09,.08,2.22,ivory);
        m.box(x,-.56,z,step-.13,1.14,.18,charcoal);
        m.box(x,-1.06,z+.18,step-.21,.13,.69,charcoal);
        m.box(x,-1.08,z+.95,step-.18,.1,.065,'#888884');
      }else{
        for(const s of [-1,1]){
          const u=x+s*step*.194;
          m.box(u,-.055,z+1.12,step*.32,.13,1.45,glass);
          m.box(u,-.14,z+1.86,step*.33,.095,.73,charcoal);
          m.box(u,-.14,z+1.07,step*.35,.14,.12,charcoal);
        }
      }
    }
  }
  m.part(capTravel).box(0,-.17,h-.19,w+.22,.41,.26,ivory);
}

function garden(m:Cards,width:number,depth:number,ground:Ground,gate:number,colour:string){
  const left=-width/2,right=width/2;
  const wall=(a:number,b:number)=>{
    const n=Math.ceil((b-a)/3);
    for(let i=0;i<n;i++){
      const w=(b-a)/n,x=a+(i+.5)*w,z=ground(x,-depth);
      m.box(x,-depth,z-.56,w,.29,1.72,'#eedfc5');
      m.box(x,-depth,z+1.16,w+.025,.35,.13,ivory);
      if(i%2===0&&w>1.3){
        const bush=m.at(x,-depth+.82,z+.32);
        bush.round(0,0,0,.56,.82,.69,'#687635');
        bush.round(0,0,.69,.82,.29,.85,'#889541');
      }
    }
  };
  wall(left,gate-1.6);
  wall(gate+1.6,right);
  // Return the boundary walls into the lot and drape the drive over the slope.
  for(const x of [left,right]){
    for(let i=0;i<5;i++){
      const d=(i+.5)*(depth+6)/5-depth,z=ground(x,d);
      m.box(x,d,z-.43,.22,(depth+6)/5,1.55,cream);
      m.box(x,d,z+1.12,.29,(depth+6)/5,.11,ivory);
    }
  }
  for(let i=0;i<4;i++){
    const a=depth*(i/4-1),b=a+depth/4;
    m.face([[-1,a],[1,a],[1,b],[-1,b]].map(([s,y])=>{
      const x=gate+s*1.48;
      return [x,y,ground(x,y)+.095];
    }),'#d9bf9f');
  }
  const z=ground(gate,-depth);
  for(const s of [-1,1]){
    m.box(gate+s*1.6,-depth,z-.43,.39,.39,1.85,cream);
    m.box(gate+s*1.6,-depth,z+1.42,.51,.51,.13,colour);
  }
  for(let j=-6;j<=6;j++)m.box(gate+j*.22,-depth,z,.075,.08,1.12,colour);
  for(const level of [.24,1.09])m.box(gate,-depth,z+level,3,.1,.095,colour);
  const x=gate>0?left+.83:right-.83,y=-depth*.53;
  const tree=m.at(x,y,ground(x,y));
  tree.box(0,0,-.18,.19,.19,2.15,'#744829');
  tree.round(0,0,1.25,.23,1.04,1.21,'#606f32',7);
  tree.round(0,0,2.46,1.04,.07,1.92,'#84903a',7);
  const treeX=x>0?right+1.25:left-1.25;
  const hedge=m.at(treeX,2,ground(treeX,2));
  hedge.round(0,0,-.34,.2,.17,2.8,'#794421');
  hedge.round(0,0,1.45,.42,1.68,1.47,'#586634',7);
  hedge.round(0,0,2.92,1.68,.17,2.65,'#77813a',7);
}

// Work in the same frame as streetWall: +x along the facade, -y outside.
export function districtDetails(id:string,ring:Rings[0],top:number,roof:string,sample:Ground,face:Face){
  const {plan,garden:depth,slot}=blocks[id];
  const edge=(i:number)=>{
    const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];
    const w=Math.hypot(u-x,v-y),a=(u+x)/2,b=(v+y)/2,c=(u-x)/w,s=(v-y)/w;
    const floor=sample(a,b);
    return {m:new Cards(face).at(a,b,floor,Math.atan2(s,c)),w,h:top-floor,
      ground:(t:number,d:number)=>sample(a+c*t-s*d,b+s*t+c*d)-floor};
  };
  if(pedroLots[id])return pedroDetails(pedroLots[id].wing,edge);
  rowDetails(id,edge,roof);
  const {m,w,h,ground}=edge(plan.front);
  if(id===gafa){
    gallery(m,w,h,false);
    const side=edge(0);
    gallery(side.m,side.w,side.h,true);
    return;
  }
  if(id==='brilhante_glass'){
    for(const i of [2,3,4,5]){
      const {m,w,h}=edge(i);
      const n=Math.ceil(w/2);
      for(let j=0;j<n;j++){
        const x=(j+.5)*w/n-w/2;
        m.box(x,-.06,0,w/n-.09,.14,h-.31,j%2?'#54717a':'#6b828e');
        m.box(x,-.16,.22,.07,.17,h-.34,cream);
      }
      for(const z of [3.3,6.6,9.9,h-.35])m.box(0,-.14,z,w,.24,.21,ivory);
      m.box(0,-.23,6.35,w,.18,.62,'#30574c');
    }
    return;
  }
  if(id==='brilhante_pharmacy'){
    for(const [width,height] of [[1.45,.46],[.46,1.45]])m.box(w*.3,-.23,2.74,width,.23,height,'#25754c');
  }
  if(!depth)return;
  const gate=((plan.door!+.5)/plan.bays![0]-.5)*w;
  garden(m,w+.75,depth,ground,gate,plan.trim!);
  const cap=m.part(capTravel);
  cap.box(0,-.38,h-.14,w+.74,.98,.17,cream);
  cap.box(0,-.44,h+.03,w+.82,1,.11,roof);
  const chimney=cap.at(w*.32,3.2,h+.26);
  chimney.box(0,0,0,.79,.69,1.68,ivory);
  chimney.box(0,0,1.68,.99,.86,.19,roof);
  chimney.box(0,0,1.87,.59,.56,.23,'#915031');
  if(plan.sash==='arched'){
    // Recessed upper storey and arched loggia on the bend.
    cap.at(-.6,2.7,h).gable(w*.72,7.3,2.52,1,plan.paint!,roof);
    for(const x of [-3,0,3])cap.box(x-.6,2.6,h+.75,1.45,.21,1.3,glass);
    for(let i=0;i<4;i++)m.box((i/4-.5)*w,-.86,-.24,.26,.26,h+.25,cream);
  }else if(slot===2||slot===4){
    for(const s of [-1,1])m.box(s*(w*.47),-.8,-.25,.24,.24,h+.21,ivory);
  }else if(slot===3||slot===0){
    const porch=m.at(gate,-.96,0);
    porch.box(0,0,h/plan.floors-.17,4.35,1.97,.19,cream);
    for(const s of [-1,1])porch.box(s*2,-.81,-.32,.2,.2,h/plan.floors+.2,plan.trim!);
  }else if(slot===5){
    for(const x of [-.65,.65]){
      cap.box(x,-.06,h+.27,.89,.16,.84,cream);
      cap.box(x,-.16,h+.31,.72,.07,.74,glass);
    }
  }
}
