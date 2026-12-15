// World-space segments shared by the road baker and static prop placement.
// Store the casing too. Testing the whole disc protects junctions and lamp feet.
type Strip={x:number;y:number;dx:number;dy:number;length2:number;radius:number};
export class StreetClearance {
  private cells=new Map<number,Strip[]>();
  add(x:number,y:number,u:number,v:number,radius:number){
    const dx=u-x,dy=v-y;
    const strip={x,y,dx,dy,length2:dx*dx+dy*dy,radius};
    for(let i=Math.floor((Math.min(x,u)-radius)/24);i<=Math.floor((Math.max(x,u)+radius)/24);i++)
      for(let j=Math.floor((Math.min(y,v)-radius)/24);j<=Math.floor((Math.max(y,v)+radius)/24);j++){
        const key=i*4096+j;
        const cell=this.cells.get(key);
        if(cell)cell.push(strip);
        else this.cells.set(key,[strip]);
      }
  }
  clear(x:number,y:number,r:number,parallelX=0,parallelY=0){
    for(let i=Math.floor((x-r)/24);i<=Math.floor((x+r)/24);i++)
      for(let j=Math.floor((y-r)/24);j<=Math.floor((y+r)/24);j++){
        const cell=this.cells.get(i*4096+j);
        if(!cell)continue;
        for(const s of cell){
          if((parallelX||parallelY)&&(s.dx*parallelX+s.dy*parallelY)**2<.44*s.length2)continue;
          const a=x-s.x,b=y-s.y;
          const t=Math.max(0,Math.min(1,(a*s.dx+b*s.dy)/(s.length2||1)));
          if((a-t*s.dx)**2+(b-t*s.dy)**2<(s.radius+r)**2)return false;
        }
      }
    return true;
  }
}

