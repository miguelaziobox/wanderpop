// Index the rendered road triangles once. A street-level walker uses the same
// surface as the renderer, including the shared junction planes.
export function pavingHeight(vertices:Float32Array,vehicleEnd=vertices.length){
  const cells=new Map<number,number[]>();
  const scale=1/8;
  for(let i=0;i<vertices.length;i+=9){
    const x=vertices[i],y=vertices[i+1],u=vertices[i+3],v=vertices[i+4],a=vertices[i+6],b=vertices[i+7];
    for(let k=Math.floor(Math.min(x,u,a)*scale);k<=Math.max(x,u,a)*scale;k++)
      for(let j=Math.floor(Math.min(y,v,b)*scale);j<=Math.max(y,v,b)*scale;j++){
        const key=k*4096+j;
        const cell=cells.get(key);
        if(cell)cell.push(i);else cells.set(key,[i]);
      }
  }
  return (x:number,y:number,vehiclesOnly=false)=>{
    const cell=cells.get(Math.floor(x*scale)*4096+Math.floor(y*scale));
    let z=-Infinity;
    if(cell)for(const i of cell){
      if(vehiclesOnly&&i>=vehicleEnd)break;
      const a=vertices[i],b=vertices[i+1],dx=x-a,dy=y-b;
      const ex=vertices[i+3]-a,ey=vertices[i+4]-b,fx=vertices[i+6]-a,fy=vertices[i+7]-b;
      const det=ex*fy-ey*fx;
      if(Math.abs(det)<1e-8)continue;
      const u=(dx*fy-dy*fx)/det,v=(ex*dy-ey*dx)/det;
      // Independent Float32 rounding at a cut can put a point a few
      // micrometres outside both triangles. Allow a sub-millimetre seam.
      const tol=.00015*Math.max(Math.abs(ex),Math.abs(ey),Math.abs(fx),Math.abs(fy))/Math.abs(det);
      if(u>=-tol&&v>=-tol&&u+v<=1+tol)z=Math.max(z,vertices[i+2]*(1-u-v)+vertices[i+5]*u+vertices[i+8]*v);
    }
    return z;
  };
}
