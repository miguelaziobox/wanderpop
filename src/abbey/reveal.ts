import * as T from 'three';
import type {Point} from './layout';

type Piece={batch:T.InstancedMesh;index:number;rest:T.Matrix4};
type Fold={pivot:T.Vector3;pieces:Piece[];node?:T.Group;rest?:T.Matrix4;delay:number;done:boolean};

// Keep furniture instanced with the architecture. Only matrices belonging to
// a fold are rewritten during the short arrival, never the geometry itself.
export class RoomReveal {
  private folds:Fold[]=[];
  private tags=new WeakMap<T.Object3D,Fold>();
  private dirty=new Set<T.InstancedMesh>();
  private elapsed=0;
  private lift=new T.Matrix4();
  private move=new T.Matrix4();
  private result=new T.Matrix4();
  private scale=new T.Vector3();
  active=false;

  private fold(pivot:T.Vector3){
    const fold:Fold={pivot,pieces:[],delay:0,done:false};
    this.folds.push(fold);
    return fold;
  }
  // Tag a run of still-unbatched children, in shell coordinates.
  mark(shell:T.Group,first:number,x:number,y:number,z:number){
    const fold=this.fold(new T.Vector3(x,y,z));
    for(let i=first;i<shell.children.length;i++)shell.children[i].traverse(o=>{
      if(o instanceof T.Mesh)this.tags.set(o,fold);
    });
  }
  bind(source:T.Mesh,batch:T.InstancedMesh,index:number){
    const fold=this.tags.get(source);
    if(!fold)return;
    const rest=new T.Matrix4();
    batch.getMatrixAt(index,rest);
    fold.pieces.push({batch,index,rest});
  }
  // Discoveries keep their own interactive joints beneath the folding parent.
  detail(node:T.Group){
    node.updateMatrix();
    const fold=this.fold(node.position.clone());
    fold.node=node;
    fold.rest=node.matrix.clone();
  }
  start(from:Point,still:boolean){
    if(still){this.finish();return}
    const distance=this.folds.map(({pivot:p})=>Math.hypot(p.x-from.x,p.z-from.z));
    const near=Math.min(...distance),span=Math.max(1,Math.max(...distance)-near);
    this.folds.forEach((f,i)=>{
      f.done=false;
      f.delay=.52+1.12*(distance[i]-near)/span+.055*(i%3);
    });
    this.elapsed=0;this.active=true;
    this.advance(0);
  }
  finish(){if(this.active)this.advance(3)}
  advance(dt:number){
    if(!this.active)return;
    this.elapsed+=dt;
    this.active=false;
    for(const f of this.folds){
      if(f.done)continue;
      const t=T.MathUtils.clamp((this.elapsed-f.delay)/.78,0,1);
      if(t<1)this.active=true;
      if(t===0&&dt>0)continue;
      f.done=t===1;
      const u=T.MathUtils.smoothstep(t,0,.8)+.052*Math.sin(Math.PI*T.MathUtils.smoothstep(t,.53,1));
      const {x,y,z}=f.pivot;
      const spread=.001+.999*Math.min(1,2*u);
      this.lift.makeRotationX((x<0?1:-1)*.52*(1-u))
        .scale(this.scale.set(spread,.002+.998*u,spread))
        .setPosition(x,y,z).multiply(this.move.makeTranslation(-x,-y,-z));
      if(f.node&&f.rest){
        f.node.matrixAutoUpdate=f.done;
        f.node.visible=t>0;
        f.node.matrix.multiplyMatrices(this.lift,f.rest);
        f.node.matrixWorldNeedsUpdate=true;
      }
      for(const {batch,index,rest} of f.pieces){
        // Keep a full-size culling volume even if the first frame is folded.
        if(!batch.boundingSphere)batch.computeBoundingSphere();
        batch.setMatrixAt(index,f.done?rest:this.result.multiplyMatrices(this.lift,rest));
        this.dirty.add(batch);
      }
    }
    this.dirty.forEach(batch=>batch.instanceMatrix.needsUpdate=true);
    this.dirty.clear();
  }
}
