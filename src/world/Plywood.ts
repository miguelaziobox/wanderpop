import type {Face,Point} from './PaperFootprint';

// Travel from the exploded pose in metres, then the part's fraction of a beat.
// A single vector per rigid piece keeps all of its vertices and cut edges together.
export type Travel=[number,number,number,number];
export const capTravel:Travel=[0,0,6.6,.32];
export const baseTravel:Travel=[0,0,.32,0];
export const birch='#f3cd95';
export function piece(emit:Face,travel:Travel):Face{
  return (p,c,override)=>emit(p,c,override??travel);
}

// Extrude toward the inside, keeping the visible face at its surveyed position.
export function ply(face:Face,p:Point[],colour:string,delta:Point){
  face(p,colour);
  const back=p.map(([x,y,z]):Point=>[x+delta[0],y+delta[1],z+delta[2]]);
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length;
    face([back[i],back[j],p[j],p[i]],birch);
  }
  face(back.reverse(),birch);
}
export function lid(emit:Face,roof:string):Face{
  const face=piece(emit,capTravel);
  return (points,colour)=>{
    if(colour===roof || colour==='#c3a681')ply(face,points,colour,[0,0,-.165]);
    else face(points,colour);
  };
}

