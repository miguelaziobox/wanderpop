import {levelGround} from './LevelGround';
import type {TerrainGrid} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';

type Ground=(x:number,y:number)=>number;

// Uniform cubic B-spline weights. They sum to one and reproduce a plane.
function cubic(t:number){
  const u=1-t;
  return [u*u*u/6,(4-6*t*t+3*t*t*t)/6,(4-6*u*u+3*u*u*u)/6,t*t*t/6];
}

// Fit the road datum before building the terrain mesh. The survey is never
// overwritten on disk. Keep the unfiltered relief outside the road corridors.
export function roadGrade(grid:TerrainGrid,projection:LocalGeoProjection){
  const {cols:w,rows:h,elevationsM:terrain,boundsWgs84:[west,south,east,north]}=grid;
  const min=projection.lonLatToLocal(west,south),max=projection.lonLatToLocal(east,north);
  const sx=(max.x-min.x)/(w-1),sy=(max.y-min.y)/(h-1);
  const bounds={minX:min.x+6,minY:min.y+6,maxX:max.x-6,maxY:max.y-6};
  const level=levelGround(grid);
  let field=Float64Array.from(terrain),scratch=field.slice();
  // Smooth locally before fitting. Only constrain gradients along the
  // mapped corridors, so a steep hillside beside a road can stay intact.
  for(let pass=0;pass<6;pass++){
    for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++)
      scratch[i]=.5*field[i]+.125*(field[i-1]+field[i+1]+field[i-w]+field[i+w]);
    [field,scratch]=[scratch,field];
  }
  level(field);
  function derivative(t:number){
    return [-.5*(1-t)**2,1.5*t*t-2*t,.5+t-1.5*t*t,.5*t*t];
  }
  // Project the cubic surface gradient onto the road tangent and normal.
  // Shared controls produce a single smooth height at intersecting ways.
  function constrain(links:{a:{x:number;y:number};b:{x:number;y:number}}[]){
    const constraints:number[]=[];
    const corridor=new Set<number>();
    for(const {a,b} of links){
      const len=Math.hypot(a.x-b.x,a.y-b.y),count=Math.ceil(len/3);
      const dx=(b.x-a.x)/len,dy=(b.y-a.y)/len;
      for(let k=0;k<count;k++){
        const u=(a.x+(b.x-a.x)*(k+.5)/count-min.x)/sx,v=(a.y+(b.y-a.y)*(k+.5)/count-min.y)/sy;
        const x=Math.min(w-3,Math.max(1,Math.floor(u))),y=Math.min(h-3,Math.max(1,Math.floor(v)));
        for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)
          if(i>=0&&j>=0&&i<w-1&&j<h-1)corridor.add(j*w+i);
        const px=cubic(u-x),py=cubic(v-y),gx=derivative(u-x),gy=derivative(v-y);
        for(let axis=0;axis<2;axis++){
          const start=constraints.length;
          constraints.push((y-1)*w+x-1,axis ? .002 : .13,0);
          let norm=0;
          for(let j=0;j<4;j++)for(let i=0;i<4;i++){
            const t=gx[i]*py[j]/sx*(axis?-dy:dx)+gy[j]*px[i]/sy*(axis?dx:dy);
            constraints.push(t);norm+=t*t;
          }
          constraints[start+2]=.84/norm;
        }
      }
    }
    const c=Float64Array.from(constraints);
    // Bound differences between adjacent spline controls as well as the
    // tangent at the centre. This keeps the shoulders on steep cuts smooth.
    const cells=Array.from(corridor);
    // Forward/backward distance transforms bound even long sustained
    // grades without hundreds of relaxation sweeps over the whole city.
    const lo=field.slice(),hi=field.slice();
    const mask=new Uint8Array(field.length);
    for(const i of cells)mask[i]=1;
    function envelope(i:number,j:number,d:number){
      if(!mask[j])return;
      lo[i]=Math.min(lo[i],lo[j]+d);
      hi[i]=Math.max(hi[i],hi[j]-d);
    }
    function propagate(){
      for(let pass=0;pass<3;pass++){
        for(let i=0;i<mask.length;i++)if(mask[i]){
          envelope(i,i-1,sx*.112);envelope(i,i-w,sy*.112);
        }
        for(let i=mask.length-1;i>=0;i--)if(mask[i]){
          envelope(i,i+1,sx*.112);envelope(i,i+w,sy*.112);
        }
      }
    }
    propagate();
    for(const i of cells)field[i]=(lo[i]+hi[i])*.5;
    // A steep approach can pull a whole junction metres above a flat
    // forecourt. Propagate its fixed datum back along the access roads.
    lo.fill(Infinity);hi.fill(-Infinity);
    level(lo,true);level(hi,true);
    propagate();
    for(const i of cells)field[i]=Math.max(hi[i],Math.min(lo[i],field[i]));
    function relax(gain:number){
      for(let k=0;k<c.length;k+=19){
        const p=c[k];
        let d=0;
        for(let j=0;j<4;j++)for(let i=0;i<4;i++)d+=c[k+3+j*4+i]*field[p+j*w+i];
        if(Math.abs(d)<=c[k+1])continue;
        const correction=(d-Math.sign(d)*c[k+1])*c[k+2]*gain;
        for(let j=0;j<4;j++)for(let i=0;i<4;i++)field[p+j*w+i]-=correction*c[k+3+j*4+i];
      }
    }
    for(let pass=0;pass<44;pass++)relax(1);
    level(field,true);
    // Limit residual curvature around the outside of tight bends.
    function smooth(i:number,a:number,b:number){
      if(!mask[a]||!mask[b])return;
      const d=(field[a]+field[b])*.5-field[i];
      if(Math.abs(d)>.17){
        const correction=(d-Math.sign(d)*.17)/3;
        field[i]+=2*correction;field[a]-=correction;field[b]-=correction;
      }
    }
    function gradeLimit(i:number,j:number,max:number){
      if(!mask[j])return;
      const d=field[i]-field[j];
      if(Math.abs(d)<=max)return;
      const adjust=.72*(d-Math.sign(d)*max);
      field[i]-=adjust;field[j]+=adjust;
    }
    for(let pass=0;pass<20;pass++){
      relax(.75);
      for(const i of cells){
        gradeLimit(i,i+1,.118*sx);gradeLimit(i,i+w,.118*sy);
        gradeLimit(i,i+w+1,.167*sx);gradeLimit(i,i+w-1,.167*sx);
        smooth(i,i-1,i+1);smooth(i,i-w,i+w);
      }
      level(field,true);
    }
  }
  const height:Ground=(x,y)=>{
    const u=(x-min.x)/sx,v=(y-min.y)/sy;
    const a=Math.floor(u),b=Math.floor(v),px=cubic(u-a),py=cubic(v-b);
    let z=0;
    for(let j=0;j<4;j++){
      const row=Math.min(h-1,Math.max(0,b+j-1))*w;
      for(let i=0;i<4;i++)z+=px[i]*py[j]*field[row+Math.min(w-1,Math.max(0,a+i-1))];
    }
    return z;
  };
  const nearest=new Float32Array(field.length).fill(Infinity);
  const bed=new Float32Array(field.length);
  // Project the road section onto nearby survey samples. Feather back to
  // the existing hillside beyond the verge, not through the wheel tracks.
  function fit(x:number,y:number,z:number,dx:number,dy:number,slope:number,r:number){
    const u=(x-min.x)/sx,v=(y-min.y)/sy;
    for(let j=Math.max(0,Math.floor(v)-2);j<=Math.min(h-1,v+2.99);j++)
      for(let i=Math.max(0,Math.floor(u)-2);i<=Math.min(w-1,u+2.99);i++){
        const a=(i-u)*sx,b=(j-v)*sy,k=j*w+i;
        const d=Math.sqrt(a*a+b*b)-r;
        if(d>16||d>=nearest[k])continue;
        nearest[k]=d;
        const f=Math.min(1,Math.max(0,(d-3)/13));
        const target=z+(a*dx+b*dy)*slope;
        bed[k]=target+(terrain[k]-target)*f*f*(3-2*f);
      }
  }
  // The ground is drawn as two triangles per cell. Constrain those exact
  // triangles below the new deck rather than adding bumps to each road quad.
  function clear(x:number,y:number,z:number){
    const u=(x-min.x)/sx,v=(y-min.y)/sy;
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const p=j*w+i,q=p+(a>b?1:w),s=p+w+1;
    const l=1-Math.max(a,b),m=Math.abs(a-b),n=Math.min(a,b);
    const excess=l*terrain[p]+m*terrain[q]+n*terrain[s]-z;
    if(excess>0){
      const shift=excess/(l*l+m*m+n*n);
      terrain[p]-=shift*l;terrain[q]-=shift*m;terrain[s]-=shift*n;
    }
  }
  function finish(vertices:number[]){
    for(let k=0;k<terrain.length;k++)if(Number.isFinite(nearest[k]))terrain[k]=bed[k];
    level(terrain,true);
    for(let i=0;i<vertices.length;i+=9){
      for(let j=i;j<i+9;j+=3){
        const k=j===i+6?i:j+3;
        clear(vertices[j],vertices[j+1],vertices[j+2]-.13);
        const count=Math.ceil(Math.hypot(vertices[j]-vertices[k],vertices[j+1]-vertices[k+1])/.75);
        for(let t=1;t<count;t++){
          const a=t/count,b=1-a;
          clear(vertices[j]*a+vertices[k]*b,vertices[j+1]*a+vertices[k+1]*b,vertices[j+2]*a+vertices[k+2]*b-.13);
        }
      }
    }
  }
  return {height,bounds,constrain,fit,finish};
}
export type RoadGrade=ReturnType<typeof roadGrade>;
