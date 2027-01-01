import * as THREE from 'three';

// Tile vertices and the view are both in city-local metres.
export function cullSurfaceTiles(group:THREE.Group,view:THREE.Frustum){
  for(const child of group.children){
    const box=(child as THREE.Mesh).geometry.boundingBox;
    child.visible=!box||view.intersectsBox(box);
  }
}

/** Shared attributes with tight per-tile bounds for frustum culling and raycasts. */
export function surfaceTiles(source:THREE.BufferGeometry, size=512): THREE.BufferGeometry[] {
  const pos=source.getAttribute('position');
  const index=source.getIndex();
  const count=index?.count??pos.count;
  if(count<30000) return [source];
  const tiles=new Map<number,{box:THREE.Box3;ids:number[]}>();
  const pt=new THREE.Vector3();
  for(let i=0;i<count;i+=3) {
    const first=index?.getX(i)??i;
    const key=Math.floor(pos.getX(first)/size)*65536+Math.floor(pos.getY(first)/size);
    let tile=tiles.get(key);
    if(!tile) {
      tile={box:new THREE.Box3(),ids:[]};
      tiles.set(key,tile);
    }
    for(let j=i;j<i+3;j++) {
      const id=index?.getX(j)??j;
      tile.ids.push(id);
      tile.box.expandByPoint(pt.fromBufferAttribute(pos,id));
    }
  }
  return Array.from(tiles.values(),({box,ids})=>{
    const g=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(source.attributes)) g.setAttribute(name,attr);
    g.setIndex(ids);
    g.boundingBox=box;
    g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    return g;
  });
}
