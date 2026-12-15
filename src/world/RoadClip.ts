type Vertex=[number,number,number];
type Plane=[number,number,number];
type Cut={planes:Plane[];x0:number;x1:number;y0:number;y1:number};
const cell=(x:number)=>Math.floor(x/16);
const key=(x:number,y:number)=>x*65536+y;

// Difference of a convex triangle and a convex road patch. Each split sends
// the outside portion to the output, carrying the original draped elevation.
function subtract(poly:Vertex[],cut:Cut,out:Vertex[][]){
  for(const [a,b,c] of cut.planes){
    let inside=0;
    for(const [x,y] of poly)if(a*x+b*y+c>=-1e-7)inside++;
    if(inside===0){out.push(poly);return}
    if(inside===poly.length)continue;
    const keep:Vertex[]=[],next:Vertex[]=[];
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length];
      const s=a*p[0]+b*p[1]+c,t=a*q[0]+b*q[1]+c;
      if(s>=-1e-7)next.push(p);
      if(s<=1e-7)keep.push(p);
      if((s>1e-7&&t< -1e-7)||(t>1e-7&&s< -1e-7)){
        const u=s/(s-t);
        const mid:Vertex=[p[0]+u*(q[0]-p[0]),p[1]+u*(q[1]-p[1]),p[2]+u*(q[2]-p[2])];
        keep.push(mid);next.push(mid);
      }
    }
    if(keep.length>=3)out.push(keep);
    if(next.length<3)return;
    poly=next;
  }
}
export class RoadClip {
  private cells=new Map<number,Cut[]>();
  add(points:number[][]){
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const cut:Cut={planes:[],x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
    points.forEach(([x,y],i)=>{
      const [u,v]=points[(i+1)%points.length];
      cut.planes.push([y-v,u-x,v*x-u*y]);
    });
    // Triangle centroids lie at most 3m from any vertex of a path ribbon.
    for(let i=cell(cut.x0-4);i<=cell(cut.x1+4);i++)for(let j=cell(cut.y0-4);j<=cell(cut.y1+4);j++){
      const k=key(i,j),list=this.cells.get(k);
      if(list)list.push(cut);else this.cells.set(k,[cut]);
    }
  }
  road(x:number,y:number,u:number,v:number,r:number){
    const len=Math.hypot(u-x,v-y);
    if(len<.1)return;
    const dx=(y-v)*r/len,dy=(u-x)*r/len;
    this.add([[x-dx,y-dy],[u-dx,v-dy],[u+dx,v+dy],[x+dx,y+dy]]);
  }
  joint(x:number,y:number,r:number,count=10){
    this.add(Array.from({length:count},(_,i)=>[x+r*Math.cos(i*2*Math.PI/count),y+r*Math.sin(i*2*Math.PI/count)]));
  }
  trim(src:number[],dst:number[],types?:number[],paving?:number[]){
    for(let i=0;i<src.length;i+=9){
      const x=src[i],y=src[i+1],u=src[i+3],v=src[i+4],a=src[i+6],b=src[i+7];
      const list=this.cells.get(key(cell((x+u+a)/3),cell((y+v+b)/3)));
      const loX=Math.min(x,u,a),hiX=Math.max(x,u,a),loY=Math.min(y,v,b),hiY=Math.max(y,v,b);
      let pieces:Vertex[][]|undefined;
      if(list)for(const cut of list){
        if(cut.x0>=hiX||cut.x1<=loX||cut.y0>=hiY||cut.y1<=loY)continue;
        if(!pieces)pieces=[[[x,y,src[i+2]],[u,v,src[i+5]],[a,b,src[i+8]]]];
        const result:Vertex[][]=[];
        for(const polygon of pieces)subtract(polygon,cut,result);
        pieces=result;
        if(!pieces.length)break;
      }
      const type=types?.[i/3]??0;
      if(!pieces){
        for(let j=0;j<9;j++)dst.push(src[i+j]);
        paving?.push(type,type,type);
      }else for(const poly of pieces)for(let j=2;j<poly.length;j++){
        const p=poly[0],q=poly[j-1],r=poly[j];
        if(Math.abs((p[0]-q[0])*(r[1]-q[1])-(p[1]-q[1])*(r[0]-q[0]))<1e-7)continue;
        dst.push(...p,...q,...r);
        paving?.push(type,type,type);
      }
    }
  }
}
