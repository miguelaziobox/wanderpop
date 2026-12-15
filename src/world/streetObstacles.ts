import treePositions from './treePositions.json';
import {squareLamps,terraces} from './squareLamps';
import {onCourt} from './SchoolGrounds';
import type {WalkSpace} from './WalkSpace';
import type {StreetClearance} from './StreetClearance';
import type {LocalGeoProjection} from '@/geo/projections';

export function streetObstacles(space:WalkSpace,clearance:StreetClearance,projection:LocalGeoProjection,data:number[][]){
  for(const [lon,lat] of treePositions){
    const {x,y}=projection.lonLatToLocal(lon,lat,0);
    if(clearance.clear(x,y,.34))space.add(x,y,x,y,.36);
  }
  for(const [x,y] of squareLamps)space.add(x,y,x,y,.27);
  for(const [u,v,a,count] of terraces)for(let i=0;i<count;i++){
    const x=u+Math.cos(a)*4.3*i,y=v+Math.sin(a)*4.3*i;
    if(clearance.clear(x,y,1.55))space.add(x,y,x,y,1.5);
  }
  // Crown centres inferred over the garden kiosk belong along its edges.
  const trees=data.filter(([x,y]:number[])=>clearance.clear(x,y,.38)&&!onCourt(x,y)
    && !(x>159&&x<176&&y>379&&y<397));
  for(const [x,y,h] of [[162,399.8,13],[158,393.1,10],[177,391.4,11]]){
      if(clearance.clear(x,y,.65))trees.push([x,y,h]);
  }
  for(const [x,y] of trees)space.add(x,y,x,y,.38);
  return trees;
}
