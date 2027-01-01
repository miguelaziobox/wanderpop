import type {Cards} from './CardModel';
import type {Ground,XY} from './PublicRealm';
import type {Point} from './PaperFootprint';

// Distance from asphalt to the first row of doorsteps in local metres.
// Interpolate the setbacks through the bends. The north side stays north
// even if a run is traversed in reverse by the network builder.
function setback(stations:[number,number,number][]){
  return (x:number,north:boolean)=>{
    const side=north?1:2;
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      if(x<=b[0])return a[side]+Math.max(0,(x-a[0])/(b[0]-a[0]))*(b[side]-a[side]);
    }
    return stations[stations.length-1][side];
  };
}
const vieira=setback([[-144,1.1,1.9],[-130,1.1,2.1],[-64,1.1,4.5],[-58,1.16,1.16],
  [-40,1.16,1.16],[-38,1.25,3.3],[0,1.15,3.9],[8,1.6,1.8]]);
export const alcobacaSidewalks={
  'way/151530813':setback([[-334,1.8,1.1],[-318,2,1],[-300,1.45,1.1],[-260,1.25,1.25],
    [-250,2.9,1.35],[-229,3,1.25],[-211,1.1,1.22],[-182,1.1,1.15],[-165,3.2,1.25],[-145,1.6,1.4]]),
  'way/151530838':setback([[-333,1.2,1.45],[-321,1.1,1.65],[-301,4.6,1.75],[-290,3.3,3.8],
    [-282,2.75,4.7],[-268,3.2,2.4],[-248,3.1,2.2],[-239,3.6,4.95],[-221,1.6,2.4],[-194,1.2,1.55]]),
  'way/151530776':()=>1.62,
  'way/422307711':setback([[241,3.5,3.4],[251,4.8,4.25],[264,5.4,4.4],[269,3.2,5.1],[289,3,5.2]]),
  'way/278570726':setback([[-374,1.45,1.45],[-361,1.95,1.6],[-356,6.45,1.65],[-343,5.75,2.1],[-338,4.4,2.4],[-326,5.2,4],
    [-319,4.15,4.4],[-311,2.1,2.6],[-305,1.8,2.6],[-302,4.6,2.6],[-294,4.6,2.6],
    [-287,3.5,2.6],[-278,1.36,2.6],[-251,1.15,2.6],[-246,1.8,2.3],[-207,1.65,2.1],
    [-198,1.4,1.15],[-175,4.6,3.1],[-160,4,1.9],[-151,2.35,1.18],[-127,1.9,1.3]]),
  'way/151530781':vieira,'way/277226904':vieira,'way/277226905':vieira
};

export function vieiraParapet(m:Cards,y:number,a:number,b:number,u:number,v:number){
  const inner=y-Math.sign(y)*.12,outer=y+Math.sign(y)*.12;
  for(const d of [inner,outer]){
    for(const [lo,hi,paint] of [[-.66,.85,'#fff5df'],[.85,1.04,'#e5a331'],[1.04,1.13,'#fff9e6']] as const){
      m.face([[a,d,u+lo],[b,d,v+lo],[b,d,v+hi],[a,d,u+hi]],paint);
    }
  }
  m.face([[a,inner,u+1.13],[b,inner,v+1.13],[b,outer,v+1.13],[a,outer,u+1.13]],'#fff9e6');
}

export function casteloWall(m:Cards,g:Ground){
  // Leave the track up to the castle and the entrance gates open.
  wall(m,g,[[-378.3,241.7],[-373,247.8],[-365,256.8],[-361.1,260.3]],2.12);
  wall(m,g,[[-357.4,253.6],[-353.8,256],[-342,262],[-338.3,263.5]],1.54,true);
  wall(m,g,[[-313.4,268.9],[-302.8,267.76],[-289.73,264.67],[-278.6,260.93],[-264.8,253.68],[-249.6,245.82]],2.58);
}

export function hillsideStreets(m:Cards,g:Ground,road?:Ground,paint=m){
  // The white retaining wall above Bombarda ends before the apartment block.
  wall(m,g,[[-317,40],[-303,50.4],[-290,60],[-282,65.9]],2.96);
  // The low wall on Maria e Oliveira leaves the driveway and bend open.
  wall(m,g,[[-383.4,124.4],[-387.5,133.7],[-391.4,142.4],[-393,146]],1.18);
  if(!road)return;
  // Short yellow hatching beside the gates on Cândido dos Reis. Project
  // directly onto the rendered grade so the paint follows the climb.
  const dx=139.71/Math.hypot(139.71,180.42),dy=180.42/Math.hypot(139.71,180.42);
  const at=(s:number,d:number):Point=>{
    const x=-328.06+s*dx+d*dy,y=37.79+s*dy-d*dx;
    return [x,y,road(x,y)+.024];
  };
  for(const start of [12,57,72,109,128]){
    for(let i=0;i<4;i++){
      const a=start+i*1.35,b=a+1.35;
      const line=[at(a,1.98),at(b,1.98),at(b,1.86),at(a,1.86)];
      const slash=[at(a,1.86),at(a+.16,1.86),at(b,.77),at(b-.16,.77)];
      for(const strip of [line,slash]){
        if(strip.every(p=>Number.isFinite(p[2])))paint.face(strip,'#e7aa3c');
      }
    }
  }
}

function wall(m:Cards,g:Ground,line:XY[],height:number,stone=false){
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],[u,v]=line[i],length=Math.hypot(u-x,v-y);
    const local=m.at(x,y,0,Math.atan2(v-y,u-x)),count=Math.ceil(length/5);
    const floor=(t:number)=>g(x+(u-x)*t/count,y+(v-y)*t/count);
    for(let j=0;j<count;j++){
      const l=j*length/count,r=(j+1)*length/count,a=floor(j),b=floor(j+1),top=Math.max(a,b)+height;
      for(const d of [-.14,.14]){
        local.face([[l,d,a-.38],[r,d,b-.38],[r,d,b+.61],[l,d,a+.61]],'#b59b77');
        local.face([[l,d,a+.61],[r,d,b+.61],[r,d,top],[l,d,top]],stone?'#a5805d':'#f3e8cd');
      }
      if(stone){
        for(let k=0;k<4;k++){
          const n=k%2?4:3;
          for(let t=0;t<n;t++){
            const x=l+(r-l)*t/n,y=l+(r-l)*(t+1)/n-.04,z=top-.32*(k+1);
            local.face([[x,.16,z],[y,.16,z],[y,.16,z+.28],[x,.16,z+.28]],(t+k)%3?'#bd966e':'#d0ad82');
          }
        }
      }
      local.box((l+r)*.5,0,top,r-l,.38,.115,'#dfcca9');
      if(!stone)local.box(l,0,a-.14,.22,.34,top-a+.24,'#eddbbd');
    }
  }
}
