import type {Face,Point} from './PaperFootprint';

// Cut crossing polygons at the vertical seam before batching. The two negative
// travel.w bytes mark fixed hinges, leaving the stair assembly untouched.
export function bookLeaves(emit:Face,ax:number,ay:number):Face{
  const side=([x,y]:Point)=>.085818*(x+ax+118.73735)+.996311*(y+ay+41.9655);
  return (points,color,travel=[0,0,0,0],crease)=>{
    const d=points.map(side);
    for(const sign of [-1,1]){
      const part:Point[]=[];
      for(let i=0;i<points.length;i++){
        const j=(i+1)%points.length,a=points[i],b=points[j];
        if(d[i]*sign>=0)part.push(a);
        if(d[i]*d[j]<0){
          const t=d[i]/(d[i]-d[j]);
          part.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
        }
      }
      if(part.length>=3)emit(part,color,[travel[0],travel[1],travel[2],(-125+sign)/255],crease);
    }
  };
}
