import {Cards} from './CardModel';
import type {Ground,XY} from './PublicRealm';
import type {WalkSpace} from './WalkSpace';

// OSM 278657699. Metres across and up the enclosure from the west jamb
// of the south gate. Paths and the chapel already have their own meshes.
const angle=-Math.atan2(.194,.981),c=Math.cos(angle),s=Math.sin(angle);
export function cemeteryPoint(u:number,v:number):XY{
  return [752.7+c*u-s*v,469.19+s*u+c*v];
}
const lime='#f4e5c8',ash='#b9ad97',iron='#384841',tile='#ae5237';
export function cemetery(model:Cards,ground:Ground,space?:WalkSpace){
  const m=model.at(...cemeteryPoint(0,0),0,angle);
  const g=(u:number,v:number)=>ground(...cemeteryPoint(u,v));
  const barrier=(a:XY,b:XY,r:number)=>space?.add(...cemeteryPoint(...a),...cemeteryPoint(...b),r);
  // Follow the slope in short courses. Gaps on Rua da Paz align with the
  // east-west passage and the side entrance below the retaining wall.
  function wall(a:XY,b:XY,h=2.05){
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),n=Math.ceil(length/4);
    barrier(a,b,.21);
    for(let i=0;i<n;i++){
      const u=a[0]+dx*(i+.5)/n,v=a[1]+dy*(i+.5)/n;
      const part=m.at(u,v,g(u,v),Math.atan2(dy,dx));
      part.box(0,0,-.8,length/n+.015,.34,h+.8,lime);
      part.box(0,0,h,length/n+.04,.48,.16,ash);
    }
  }
  wall([-23.4,-.2],[0,0]);wall([2.3,.1],[26.1,.8]);
  wall([-23.4,-.2],[-23.9,38.2]);wall([-23.9,41],[-24.9,114.4]);
  wall([-24.8,117.4],[-25.4,239.7]);wall([-25.4,239.7],[-1.6,240]);
  wall([2,240],[26.7,239.6]);wall([26.7,239.6],[26.9,137.7]);
  wall([26.9,137.7],[25.5,137.6]);wall([25.5,137.6],[26.1,.8]);
  for(const v of [143.3,193.3])for(const side of [-1,1])wall([side*2,v],[side*22.5,v-.4*side],.82);
  for(const [u,v] of [[0,0],[2.3,.1],[-1.6,240],[2,240],[-23.9,38.2],[-23.9,41],[-24.9,114.4],[-24.8,117.4]]){
    const post=m.at(u,v,g(u,v));
    post.box(0,0,-.4,.65,.65,3.14,lime);
    post.box(0,0,2.74,.87,.87,.22,ash);
    post.round(0,0,2.96,.34,.08,.56,lime,4);
    barrier([u,v],[u,v],.34);
  }
  // Twin open iron leaves and a stone cross above the south entrance.
  const gate=m.at(1.15,.05,g(1.15,.05));
  gate.box(0,0,2.72,3.18,.5,.38,lime);
  gate.box(0,0,3.1,.15,.17,1.22,ash);
  gate.box(0,0,3.86,.8,.17,.14,ash);
  for(const side of [-1,1]){
    for(let k=0;k<6;k++)gate.box(side*.95,.2+k*.18,.12,.055,.055,2.24,iron);
    for(const z of [.3,1.9])gate.box(side*.95,.65,z,.07,1.05,.08,iron);
    barrier([1.15+side*.95,.2],[1.15+side*.95,1.1],.05);
  }
  // Interpret the plots in groups, leaving the central avenue, chapel
  // returns and lateral aisles clear. No individual inscriptions.
  const marble=['#eee6da','#c7c7bc','#fbf3dc','#93918c','#ded1c1'];
  for(const side of [-1,1]){
    for(const v of [8,17,26,34,61,90,120,151,182,206,233]){
      const u=side*3.1+.65;
      const tree=m.at(u,v,g(u,v));
      tree.round(0,0,-.4,.18,.13,2.2,'#674d32',5);
      tree.round(0,0,1.1,.54,.91,1.9,'#354e32',7);
      tree.round(0,0,3,.91,.05,4+(v%3)*.35,'#48613a',7);
      barrier([u,v],[u,v],.31);
    }
    for(let i=0;i<8;i++){
      const u=1.1+side*(3.65+(i%2)*4.15),v=4+Math.floor(i/2)*8.55;
      const house=m.at(u,v,g(u,v),-side*Math.PI/2);
      const h=2.95+(i%3)*.29;
      house.gable(2.42,3.5,h,.84,i%2?lime:'#d4c6ad',i%3?ash:tile);
      house.box(0,1.75,h-.3,2.64,3.68,.22,lime);
      house.box(0,1.75,-.4,2.53,3.56,.84,ash);
      for(const x of [-1,1])house.box(x,-.06,.36,.19,.2,h-.61,lime);
      house.box(0,-.05,-.2,1.44,.16,2.65,ash);
      house.box(0,-.15,-.15,1.08,.08,2.41,iron);
      for(const x of [-.32,0,.32])house.box(x,-.2,.06,.045,.04,2.15,'#aea47d');
      house.box(0,-.27,h+.64,.12,.14,.95,lime);
      house.box(0,-.27,h+1.23,.62,.14,.12,lime);
      barrier([u,v],[u+side*3.5,v],1.22);
    }
    for(let row=0;row<72;row++){
      const v=3+row*3.26;
      if([39.5,115.9,135.7,143.3,168.5,193.3,215.7].some(y=>Math.abs(v-y)<2.65))continue;
      for(let j=0;j<9;j++){
        if(v<57&&j<4)continue;
        const u=.65+side*(5.6+j*2.08),key=row*31+j*13+side;
        const plot=m.at(u,v,g(u,v)),color=marble[key%5];
        plot.box(0,0,-.34,1.38,2.32,.72,color);
        plot.box(0,.94,.37,1.06,.22,.69+(key%3)*.16,color);
        plot.face([[-.49,-.91,.39],[.49,-.91,.39],[.49,.62,.39],[-.49,.62,.39]],key%4?lime:'#798157');
        if(key%5===0){
          plot.box(0,.93,1.04,.1,.11,.73,iron);
          plot.box(0,.93,1.54,.48,.11,.09,iron);
        }
        barrier([u,v-.56],[u,v+.56],.68);
      }
    }
  }
}
