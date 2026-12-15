import type {Ground,XY} from './PublicRealm';

type Box=(x:number,y:number,z:number,w:number,d:number,h:number,color:string,roll?:number,yaw?:number)=>void;
const parchment='#ffdfab',sand='#d6a875',lime='#edc892',ink='#604331';
// DGT foundation traces, with the keep and albarrã dimensions from
// Românico Digital, Alcobaça pp. 214–215. Heights are interpretive.
const outline:XY[]=[[-346,206],[-305,187],[-299,192],[-307,206],[-315,211],[-324,222],[-333,228],[-347,233],[-354,224]];
const turrets:XY[]=[[-346,206],[-334,200.4],[-322,194.9],[-354,224],[-347,233],[-333,228],[-315,211]];
export function raiseCastle(box:Box,g:Ground,t:number,base:number){
  const progress=(delay:number)=>{
    const u=Math.max(.001,Math.min(1,(t-delay)*.82,(8-t)*1.4));
    return u*u*(3-2*u);
  };
  function local(x:number,y:number,a:number,delay:number){
    const c=Math.cos(a),s=Math.sin(a),z=g(x,y)-base-2;
    const k=progress(delay);
    return (u:number,v:number,h:number,w:number,d:number,r:number,color:string)=>{
      box(x-(-328)+u*c-v*s,y-215+u*s+v*c,z+(h+r/2)*k,w,d,r*k,color,0,a);
    };
  }
  for(const [i,[x,y]] of outline.entries()){
    const [u,v]=outline[(i+1)%outline.length],a=Math.atan2(v-y,u-x),l=Math.hypot(u-x,v-y);
    const n=Math.ceil(l/6);
    for(let j=0;j<n;j++){
      const b=(j+.5)/n,w=l/n,wall=local(x+b*(u-x),y+b*(v-y),a,.09*i);
      const gate=i===8&&j===1;
      wall(0,0,gate?6:0,w+.12,2.1,gate?5:11,j%2?sand:lime);
      if(gate)for(const side of [-1,1])wall(side*(w+2.7)/4,0,0,(w-2.7)/2,2.1,6,sand);
      wall(0,0,10.7,w+.14,2.47,.53,parchment);
      for(let f=0;f<3;f++)wall((f-1)*w/3,-.67,11.2,w*.19,.92,1.05,lime);
    }
  }
  function tower(x:number,y:number,w:number,d:number,h:number,a:number,delay:number,big=false){
    const part=local(x,y,a,delay),steps=big?6:3;
    for(let j=0;j<steps;j++)part(0,0,h*j/steps,w,d,h/steps+.02,j%2?sand:lime);
    part(0,0,h-.6,w+.6,d+.6,.62,parchment);
    part(0,0,h,w-.4,d-.4,.11,ink);
    for(const s of [-1,1]){
      const n=Math.max(2,Math.round(w/2)),m=Math.max(2,Math.round(d/2));
      for(let j=0;j<n;j++)part((j+.5)*w/n-w/2,s*(d-.8)/2,h,w*.59/n,.83,1.23,lime);
      for(let j=0;j<m;j++)part(s*(w-.8)/2,(j+.5)*d/m-d/2,h,.83,d*.59/m,1.23,lime);
      for(let j=0;j<(big?3:1);j++){
        part(0,s*(d+.06)/2,h-4-j*4,.44,.12,1.64,ink);
        part(s*(w+.06)/2,0,h-4-j*4,.12,.44,1.64,ink);
      }
    }
  }
  turrets.forEach(([x,y],i)=>tower(x,y,3.55,4,13.4,-.44,.55+i*.12));
  tower(-306,190,14.3,8,21,-.57,1.36,true);
  tower(-358,212,11.3,11.3,23,.42,1.72,true);
  const passage=local(-351,215,.42,1.6);
  passage(0,0,9,6.6,2.2,.53,ink);
  for(const s of [-1,1])passage(0,s,9.5,6.6,.15,1,parchment);
  const patio=local(-329,214,-.45,.23);
  patio(0,0,2,5,4,.65,parchment);patio(0,0,2.65,4,3,.08,'#467171');
  for(const x of [-3,3])for(const y of [-2,2])patio(x,y,2,.56,.56,3.1,sand);
}
