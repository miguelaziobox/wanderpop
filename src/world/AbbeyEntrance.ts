import type {TerrainGrid} from '@/schemas/citySchema';
import type {Ground} from './PublicRealm';
import type {WalkSpace} from './WalkSpace';

// Middle of the two surveyed west-front segments of way 1120306742.
const x0=-118.73735,y0=-41.9655,c=-.085818,s=-.996311;
export function entranceGround(g:Ground):Ground{
  return (u,v)=>g(x0+c*u-s*v,y0+s*u+c*v);
}
export function gradeWestFront(grid:TerrainGrid){
  if(grid.cols!==393||grid.rows!==481||grid.stepM!==8)return;
  // Remove the stair and portal returns in the coarse height field. The model
  // supplies the steps themselves. Keep the fall towards the rest of the square.
  for(let y=-56;y<=-24;y+=8)for(let x=-136;x<=-112;x+=8){
    grid.elevationsM[(y+1760)/8*393+(x+1680)/8]=.06-.009*(y+42)+.006*(x+130);
  }
}
export function westStair(g:Ground){
  const at=entranceGround(g),toe=-11.52,run=.82,rise=.16;
  let low=Infinity,high=-Infinity;
  for(let u=-16;u<=16;u+=2)for(let v=toe;v<=.5;v+=1){
    const z=at(u,v);
    low=Math.min(low,z);
    if(v===toe&&Math.abs(u)<=10)high=Math.max(high,z);
  }
  const first=high+.215;
  const width=(k:number)=>k<3?20.4-1.2*k:16.8;
  const edge=toe+3*run,inner=width(3)/2,outer=16.3;
  return {toe,run,rise,first,foot:low-.56,width,landing:first+7*rise,edge,inner,outer,
    blockReturns(space:WalkSpace){
      const xy=(u:number,v:number):[number,number]=>[x0+c*u-s*v,y0+s*u+c*v];
      // Fill the raised side terraces while leaving the central flight clear.
      for(const side of [-1,1]){
        const r=(-3.1-edge)/2,v=edge+r;
        space.add(...xy(side*(inner+r),v),...xy(side*(outer-r),v),r);
        for(const y of [edge+.25,-3.35]){
          space.add(...xy(side*(inner+.25),y),...xy(side*(outer-.25),y),.28);
        }
        space.add(...xy(side*2.6,-2.86),...xy(side*13.4,-2.86),.42);
      }
    },
    walk(x:number,y:number){
      const u=c*(x-x0)+s*(y-y0),v=c*(y-y0)-s*(x-x0);
      const k=Math.min(7,Math.floor((v-toe)/run));
      if(k<0||v>-.3||Math.abs(u)>width(k)/2-.15)return -Infinity;
      return first+rise*k-.17;
    }};
}
