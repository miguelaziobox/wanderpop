import type {TerrainGrid} from '@/schemas/citySchema';
import type {XY} from './PublicRealm';
import {panoramaLocal} from './Panorama';

// Combined outlines of Praça 25 de Abril and its parking (1124300989,
// 459593529), then the Panorama forecourt and western garden (276546403).
// Datum in local metres, estimated from nearby survey cells.
const sites:{rim:XY[];level:number}[]=[
  {rim:[[-224,-49],[-194,-87],[-162,-111],[-135,-133],[-128,-133],[-114,57],[-135,56]],level:-.51},
  {rim:[[-168,1069],[-155,1003],[-108,1012],[-78,1009],[-10,1023],[-25,1109],[-92,1097],[-123,1078]],level:-5.72}
];
function outside(x:number,y:number,rim:XY[]){
  let distance=Infinity,inside=false;
  for(let i=0,j=rim.length-1;i<rim.length;j=i++){
    const [a,b]=rim[j],[c,d]=rim[i],dx=c-a,dy=d-b;
    if((b>y)!==(d>y)&&x<a+dx*(y-b)/dy)inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    distance=Math.min(distance,Math.hypot(x-a-dx*t,y-b-dy*t));
  }
  return inside?0:distance;
}
export function levelGround(grid:TerrainGrid){
  const pads:{i:number;level:number;mix:number}[]=[];
  if(grid.cityId==='alcobaca'&&grid.cols===393&&grid.rows===481&&grid.stepM===8){
    for(const {rim,level} of sites){
      const xs=rim.map(p=>p[0]),ys=rim.map(p=>p[1]);
      const left=Math.floor(Math.min(...xs)/8)-7,right=Math.ceil(Math.max(...xs)/8)+7;
      const bottom=Math.floor(Math.min(...ys)/8)-7,top=Math.ceil(Math.max(...ys)/8)+7;
      for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
        const d=outside(x*8,y*8,rim);
        if(d>54)continue;
        const t=Math.min(1,Math.max(0,(54-d)/42));
        const i=(y+220)*grid.cols+x+210;
        const mix=t*t*(3-2*t);
        grid.elevationsM[i]+=(level-grid.elevationsM[i])*mix;
        pads.push({i,level,mix});
      }
    }
    // The survey climbs towards Continente. Spread that rise across the
    // whole east lot instead of leaving a steep lip under the outer bays.
    for(let y=126;y<=143;y++)for(let x=-5;x<=7;x++){
      const [u,v]=panoramaLocal(x*8,y*8);
      const distance=Math.max(51-u,u-81,-4-v,v-71,0);
      if(distance>=13)continue;
      const t=1-distance/13,mix=t*t*(3-2*t);
      const level=-5.72+Math.max(0,u-45)*.13;
      const i=(y+220)*grid.cols+x+210;
      grid.elevationsM[i]+=(level-grid.elevationsM[i])*mix;
      pads.push({i,level,mix});
    }
  }
  // Also constrain the spline controls and restore the flat core after
  // road fitting, before the final triangle-to-deck clearance pass.
  return (z:number[]|Float64Array,coreOnly=false)=>{
    for(const {i,level,mix} of pads)if(!coreOnly||mix===1)z[i]=mix===1?level:z[i]+(level-z[i])*mix;
  };
}
