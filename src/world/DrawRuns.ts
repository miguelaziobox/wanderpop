import * as THREE from 'three';

// Merged meshes are built in spatially coherent runs (houses, benches,
// pavement details). Keep face order and vertex attributes intact, including
// the building IDs used for picking. Only the draw index changes with the view.
const runs=new WeakMap<THREE.BufferGeometry,DrawRuns>();
const stride=96*3;

export function fullIndices(geometry:THREE.BufferGeometry){
  return runs.get(geometry)?.source??geometry.index?.array;
}

class DrawRuns {
  readonly source:THREE.TypedArray;
  private bounds=new THREE.Box3();
  private boxes:THREE.Box3[]=[];
  private visible:boolean[]=[];
  private index:THREE.BufferAttribute;
  private count:number;

  constructor(private geometry:THREE.BufferGeometry,x:number,y:number){
    const pos=geometry.getAttribute('position');
    if(!geometry.index){
      const ids=pos.count>65535?new Uint32Array(pos.count):new Uint16Array(pos.count);
      for(let i=0;i<ids.length;i++)ids[i]=i;
      geometry.setIndex(new THREE.BufferAttribute(ids,1));
    }
    this.index=geometry.index!;
    this.source=this.index.array.slice();
    this.count=this.source.length;
    const point=new THREE.Vector3(),offset=new THREE.Vector3(x,y,0);
    for(let i=0;i<this.source.length;i+=stride){
      const box=new THREE.Box3();
      const end=Math.min(i+stride,this.source.length);
      for(let j=i;j<end;j++)box.expandByPoint(point.fromBufferAttribute(pos,this.source[j]));
      box.translate(offset).expandByScalar(.02);
      this.boxes.push(box);
      this.bounds.union(box);
      this.visible.push(true);
    }
  }

  update(view?:THREE.Frustum){
    if(view&&!view.intersectsBox(this.bounds)){
      this.geometry.setDrawRange(0,0);
      return;
    }
    let changed=false;
    for(let i=0;i<this.boxes.length;i++){
      const show=!view||view.intersectsBox(this.boxes[i]);
      if(this.visible[i]!==show){
        changed=true;
        this.visible[i]=show;
      }
    }
    if(!changed){
      this.geometry.setDrawRange(0,this.count);
      return;
    }
    let count=0;
    for(let i=0;i<this.visible.length;){
      if(!this.visible[i]){i++;continue}
      const start=i*stride;
      while(this.visible[++i]){ /* combine adjacent runs into one copy */ }
      const end=Math.min(i*stride,this.source.length);
      this.index.array.set(this.source.subarray(start,end),count);
      count+=end-start;
    }
    this.count=count;
    this.geometry.setDrawRange(0,count);
    if(count){
      this.index.clearUpdateRanges();
      this.index.addUpdateRange(0,count);
      this.index.needsUpdate=true;
    }
  }
}

// A missing view restores all faces for shader-driven folds and story scenes.
export function cullDrawRuns(geometry:THREE.BufferGeometry,view?:THREE.Frustum,x=0,y=0){
  let batch=runs.get(geometry);
  if(!batch){
    if(!view||(geometry.index?.count??geometry.attributes.position.count)<stride*4)return;
    batch=new DrawRuns(geometry,x,y);
    runs.set(geometry,batch);
  }
  batch.update(view);
}
