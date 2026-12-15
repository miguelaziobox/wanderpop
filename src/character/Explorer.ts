import * as THREE from 'three';
import { PALETTE_HEX } from '@/materials/MaterialPalette';

// Sheet coordinates: 1000 units from the soles to the crown, Z up, +Y forward.
// Every piece belongs to a single rigid joint. No interpolation across paper seams.
const unit=.002;
type Pair=[number,number];
type Point=[number,number,number];
type Level=[z:number,rx:number,ry:number,x?:number,y?:number];
const tau=2*Math.PI;
const hat=PALETTE_HEX.traveler_hat,shirt=PALETTE_HEX.traveler_coat,pack=PALETTE_HEX.traveler_pack;
const skin=PALETTE_HEX.traveler_skin,boots=PALETTE_HEX.traveler_boots;
const vest='#294868',band='#235885',scarf='#41759a',map='#ffe0ab',paper='#fff0d4';
const straw='#edab61',russet='#9b542b',coffee='#60351f',ink='#3d2219',silver='#e3c9ad';
const joints=[
  ['Body',0,0,350],['Head',0,0,650],
  ['Left sleeve',-92,0,620],['Right sleeve',92,0,620],
  ['Left thigh',-53,0,365],['Right thigh',53,0,365],
  ['Left shin',-53,0,203],['Right shin',53,0,203],
  ['Left boot',-61,0,80],['Right boot',61,0,80],
] as const;
export function explorerRig(){
  const bones=joints.map(([name,x,y,z])=>{
    const bone=new THREE.Bone();
    bone.name=name;
    bone.position.set(x*unit,y*unit,z*unit);
    return bone;
  });
  for(let i=1;i<bones.length;i++){
    const parent=i>=6?bones[i-2]:bones[0];
    bones[i].position.sub(parent.getWorldPosition(new THREE.Vector3()));
    parent.add(bones[i]);
  }
  return bones;
}

export function explorerGeometry(detail:boolean){
  const pos:number[]=[],colors:number[]=[],indices:number[]=[],joint:number[]=[],weights:number[]=[];
  const palette=new Map<string,number[]>(),n=12;
  let bone=0,wrap=false;
  function vertex([x,y,z]:Point,col:string){
    let rgb=palette.get(col);
    if(!rgb){
      rgb=new THREE.Color(col).toArray().map(c=>Math.round(c*255));
      palette.set(col,rgb);
    }
    const i=pos.length/3;
    if(wrap&&y>65)y-=Math.min(31,x*x*.0046);
    pos.push(x*unit,y*unit,z*unit);
    colors.push(...rgb);joint.push(bone,0,0,0);weights.push(255,0,0,0);
    return i;
  }
  function face(p:Point[],col:string){
    const first=pos.length/3;
    for(const v of p)vertex(v,col);
    for(let i=2;i<p.length;i++)indices.push(first,first+i-1,first+i);
  }
  // Polygonal stacks also handle bent sleeves, flared trousers and sloping hat.
  function stack(levels:Level[],col:string,sides=n,tilt=0,cap=true){
    let last:number[]=[];
    for(const [z,w,d,x=0,y=0] of levels){
      const ring:number[]=[];
      for(let i=0;i<sides;i++){
        const a=tau*i/sides,u=Math.cos(a)*w,v=Math.sin(a)*d;
        ring.push(vertex([x+u,y+v,z+v*tilt],col));
      }
      if(last.length){
        for(let i=0;i<sides;i++){
          const j=(i+1)%sides;
          indices.push(last[i],last[j],ring[j],last[i],ring[j],ring[i]);
        }
      }else if(cap)for(let i=2;i<sides;i++)indices.push(ring[0],ring[i],ring[i-1]);
      last=ring;
    }
    if(cap)for(let i=2;i<sides;i++)indices.push(last[0],last[i-1],last[i]);
  }
  // Paper cutouts on the front or back. Add a visible cut edge on thick pieces.
  function cut(path:Pair[],y:number,col:string,depth=0,edge=col){
    const start=pos.length/3;
    for(const [x,z] of path)vertex([x,y,z],col);
    const tris=THREE.ShapeUtils.triangulateShape(path.map(p=>new THREE.Vector2(...p)),[]);
    for(const [a,b,c] of tris)
      indices.push(start+a,start+b,start+c);
    if(!depth)return;
    const back=y-Math.sign(y)*depth;
    for(let i=0;i<path.length;i++){
      const [x,z]=path[i],[u,w]=path[(i+1)%path.length];
      face([[x,y,z],[u,y,w],[u,back,w],[x,back,z]],edge);
    }
    const end=pos.length/3;
    for(const [x,z] of path)vertex([x,back,z],edge);
    for(const [a,b,c] of tris)indices.push(end+c,end+b,end+a);
  }
  function rect(x:number,y:number,z:number,w:number,h:number,col:string){
    face([[x-w/2,y,z-h/2],[x+w/2,y,z-h/2],[x+w/2,y,z+h/2],[x-w/2,y,z+h/2]],col);
  }
  function oval(x:number,y:number,z:number,w:number,h:number,col:string,sides=10){
    face(Array.from({length:sides},(_,i)=>[x+w*Math.cos(tau*i/sides),y,z+h*Math.sin(tau*i/sides)]),col);
  }
  function stroke(a:Pair,b:Pair,y:number,width:number,col:string){
    const dx=b[0]-a[0],dz=b[1]-a[1],f=width/(2*Math.hypot(dx,dz)),u=dz*f,v=-dx*f;
    face([[a[0]+u,y,a[1]+v],[b[0]+u,y,b[1]+v],[b[0]-u,y,b[1]-v],[a[0]-u,y,a[1]-v]],col);
  }
  function seam(a:Pair,b:Pair,y:number,count:number){
    const at=(t:number):Pair=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
    for(let i=0;i<count;i++)stroke(at(i/count),at((i+.62)/count),y,2.1,map);
  }
  function button(x:number,y:number,z:number,r:number){
    oval(x,y,z-2,r+1,r+1,coffee);
    oval(x,y+Math.sign(y),z,r,r,straw);
    for(const d of [-1,1])for(const e of [-1,1])
      oval(x+d*r*.24,y+Math.sign(y)*2,z+e*r*.24,r*.13,r*.13,ink,4);
  }
  function pouch(w:number,bottom:number,top:number,y:number,depth:number,col:string){
    cut([[-w+9,top],[-w,top-9],[-w,bottom+18],[-w+6,bottom+6],[-w+19,bottom],
      [w-19,bottom],[w-6,bottom+6],[w,bottom+18],[w,top-9],[w-9,top]],y,col,depth,russet);
  }

  if(!detail){
    // Keep the main colour blocks and silhouette at city scale.
    stack([[346,108,83],[395,104,82]],shirt,6);
    stack([[382,117,95],[634,94,77]],vest,7);
    cut([[-25,613],[-57,373],[57,373],[25,613]],97,shirt);
    cut([[-52,614],[0,579],[20,533],[15,582],[48,614]],103,scarf);
    rect(0,98,438,104,29,coffee);
    stack([[619,38,38],[709,38,38]],skin,5);
    cut([[-97,592],[-97,409],[97,409],[97,592]],-168,pack,112,russet);
    rect(0,-170,535,179,93,hat);
    oval(0,-171,462,18,18,straw,6);
    stack([[585,22,22,100,-99],[659,25,25,125,-96]],map,5);
    for(const [i,s] of [-1,1].entries()){
      bone=2+i;
      stack([[423,37,42,s*134],[623,35,41,s*94]],shirt,5);
      stack([[319,21,27,s*151],[430,23,27,s*131]],skin,5);
      bone=4+i;
      stack([[171,48,50,s*58],[376,48,56,s*54]],russet,6);
      bone=6+i;
      stack([[71,25,26,s*61],[204,30,31,s*58]],skin,5);
      stack([[158,51,52,s*58],[201,52,54,s*57]],map,5);
      bone=8+i;
      stack([[0,56,86,s*63,28],[60,55,80,s*63,24],[96,41,42,s*62,-4]],boots,6);
    }
    bone=1;
    stack([[699,108,86,0,-15],[826,138,111,0,-12],[861,93,79]],silver,8);
    stack([[726,87,83,0,20],[859,94,84,0,16]],skin,8);
    cut([[-83,755],[-55,693],[0,672],[55,693],[83,755]],109,paper,47,silver);
    for(const s of [-1,1])oval(s*34,108,805,11,16,ink,5);
    stack([[763,19,21,0,118],[805,14,13,0,104]],'#ed9855',5);
    stack([[833,198,197],[849,198,197],[872,103,107]],hat,12,.235);
    stack([[849,112,112],[944,90,90],[993,51,49]],hat,9,.13);
    stack([[866,114,115],[902,108,109]],band,9,.215,false);
  }else{
    // Cream tunic, navy waistcoat and split lapels.
    stack([[347,107,83],[447,94,77],[610,90,73],[640,73,61]],shirt);
    stack([[383,116,91],[596,100,80],[637,84,66]],vest);
    cut([[-27,612],[-60,361],[60,361],[27,612]],94,shirt,29,'#e1b581');
    rect(0,96,435,118,36,coffee);
    rect(0,98,435,47,37,straw);
    rect(0,99,435,33,23,coffee);
    rect(-11,100,435,19,4,straw);
    stack([[613,54,49],[650,43,43],[718,39,39]],skin,8);
    stack([[613,68,61],[649,58,50]],shirt,10);
    cut([[-30,629],[0,599],[30,629],[0,647]],102,skin,70,shirt);
    for(const s of [-1,1]){
      const side=(points:Pair[]):Pair[]=>points.map(([x,z])=>[x*s,z]);
      cut(side([[19,619],[58,380],[118,392],[99,595],[71,638]]),101,vest,50,'#1f3a55');
      cut(side([[9,594],[41,655],[60,635],[45,595]]),104,map,63,shirt);
      cut(side([[5,595],[69,633],[57,603],[25,580]]),107,band,16,vest);
      cut(side([[3,595],[29,567],[42,524],[16,539],[0,578]]),110,scarf,7,band);
      stroke([s*11,578],[s*31,545],111,3,band);
      seam([s*33,598],[s*64,396],103,14);
      seam([s*66,395],[s*110,403],103,4);
      // Saddle straps wrap over the shoulder and join the satchel.
      cut(side([[66,632],[85,639],[100,618],[112,480],[93,506]]),106,pack,28,russet);
      const strap:Pair[]=[[-109,576],[-97,611],[-65,637],[-26,646],[36,646],[74,638],[100,620],[102,583]];
      for(let j=1;j<strap.length;j++){
        const [u,h]=strap[j-1],[v,k]=strap[j];
        face([[s*66,u,h],[s*95,u,h],[s*95,v,k],[s*66,v,k]],pack);
        face([[s*95,u,h],[s*95,u,h-10],[s*95,v,k-10],[s*95,v,k]],russet);
      }
      seam([s*82,617],[s*100,515],107,7);
      button(s*57,107,496,13);button(s*65,107,450,13);
    }
    oval(0,115,594,16,16,band);
    oval(-3,116,597,10,10,scarf);

    // A leather-look paper satchel, rolled chart and twin-tower abbey stamp.
    pouch(101,393,593,-165,108,pack);
    pouch(93,477,584,-178,16,hat);
    button(0,-181,452,20);
    cut([[-49,588],[-47,607],[-34,619],[34,619],[47,607],[49,588],[37,588],[32,605],[-32,605],[-37,588]],-129,pack,12,coffee);
    for(const s of [-1,1]){
      seam([s*83,572],[s*83,500],-180,6);
      seam([s*88,472],[s*88,419],-167,5);
      const x=s*30;
      rect(x,-181,524,17,45,coffee);
      cut([[x-11,546],[x,565],[x+11,546]],-181,coffee);
      rect(x,-182,536,7,11,hat);rect(x,-182,510,7,13,hat);
      stroke([0,543],[x,525],-181,3.8,coffee);
    }
    seam([-68,487],[68,487],-180,10);seam([-71,406],[71,406],-167,11);
    rect(0,-181,501,82,4,coffee);rect(0,-181,527,49,4,coffee);
    oval(0,-181,515,10,10,coffee);oval(0,-182,515,6,6,hat);
    for(const a of [0,Math.PI/3,2*Math.PI/3])
      stroke([-8*Math.cos(a),515-8*Math.sin(a)],[8*Math.cos(a),515+8*Math.sin(a)],-183,1.8,coffee);
    // A stitched side sleeve holds the scroll above the bag.
    stack([[501,19,23,96,-96],[586,27,30,101,-96]],pack,9);
    stack([[577,29,32,101,-96],[591,29,32,101,-96]],russet,9);
    stack([[589,23,24,101,-96],[659,25,26,125,-96]],map,10);
    stack([[658,19,20,125,-96],[660,19,20,125,-96]],coffee,8);
    stack([[660,12,12,125,-96],[661,12,12,125,-96]],shirt,8);
    stack([[661,8,8,125,-96],[662,8,8,125,-96]],russet,8);
    for(const offset of [0,8])stack([[593+offset,28,29,103+offset*.35,-96],[599+offset,28,29,105+offset*.35,-96]],offset?russet:straw,10);

    for(const [i,s] of [-1,1].entries()){
      bone=2+i;
      stack([[443,33,38,130*s],[599,39,44,98*s],[627,25,25,95*s]],shirt,9);
      stack([[425,41,43,134*s],[469,43,44,126*s]],map,9);
      stack([[362,22,25,s*146],[437,23,24,s*132]],skin,7);
      stack([[315,14,19,s*147,8],[327,24,31,s*150,7],[366,25,30,s*147,6],[380,17,21,s*144]],skin,8);
      stack([[332,8,11,s*129,28],[345,12,14,s*128,26],[361,11,15,s*136,21]],skin,7);
      bone=4+i;
      stack([[181,45,47,s*58],[351,49,59,s*53],[379,47,52,s*53]],russet,10);
      bone=6+i;
      stack([[78,24,26,s*61],[204,29,32,s*58]],skin,7);
      stack([[160,52,53,s*58],[201,54,54,s*57]],'#d69862',10);
      bone=8+i;
      stack([[0,56,86,s*63,28],[22,57,88,s*63,28]],straw,12);
      stack([[20,56,86,s*63,28],[53,55,80,s*63,24],[72,45,62,s*63,10],[99,41,42,s*62,-4]],boots,12);
      stack([[92,43,44,s*62,-4],[101,43,44,s*62,-4]],coffee,10);
      face([[s*29,42,89],[s*96,42,89],[s*102,64,81],[s*24,64,81]],straw);
      for(const d of [-1,1]){
        const u=(63+d*34)*s;
        face([[u,42,89],[u,64,81],[u+d*12*s,64,56],[u+d*12*s,42,59]],pack);
      }
    }

    bone=1;
    // Layered hair sits behind the face and curls around the nape.
    stack([[691,77,69,0,-18],[735,122,98,0,-13],[819,127,111,0,-8],[882,90,88]],silver,n);
    stack([[700,69,61,0,26],[741,92,81,0,23],[838,91,85,0,16],[878,71,70,0,13]],skin,n);
    for(let i=0;i<11;i++){
      const a=Math.PI*i/10,c=Math.cos(a),v=-Math.sin(a);
      stack([[695+i%3*8,9,10,116*c,101*v],[719,28,28,109*c,97*v],[775,26,24,105*c,91*v]],i%2?paper:silver,6);
    }
    for(const s of [-1,1]){
      const side=(points:Pair[]):Pair[]=>points.map(([x,z])=>[x*s,z]);
      cut(side([[66,851],[89,833],[106,822],[126,815],[148,818],[136,802],[112,793],[93,796],[73,816]]),65,paper,28,silver);
      cut(side([[88,842],[139,800],[149,779],[141,772],[117,782],[95,793]]),37,silver,75,'#ccb194');
      cut(side([[86,787],[112,768],[133,763],[151,771],[141,750],[123,743],[100,749],[80,760]]),36,paper,56,silver);
      stack([[750,14,16,s*98,53],[778,25,24,s*97,52],[799,15,12,s*96,55]],skin,8);
      oval(s*96,77,775,24,28,skin);
      oval(s*98,78,773,12,17,'#d7844e');
      cut(side([[70,838],[86,829],[91,772],[83,764],[72,776]]),82,paper,20,silver);
      wrap=true;
      oval(s*58,107,770,14,14,'#eb8454');
      cut(side([[17,843],[26,858],[53,855],[72,838],[70,829],[47,839]]),110,paper,19,silver);
      oval(s*34,111,805,9,16,ink);
      oval(s*32,112,812,2,2,shirt,6);
      wrap=false;
    }
    stack([[679,41,40,0,66],[712,77,62,0,47],[759,84,53,0,53]],paper,12);
    for(const s of [-1,1]){
      stack([[694,7,9,s*59,59],[717,19,34,s*61,60],[750,22,36,s*65,54]],silver,7);
    }
    cut([[-87,745],[-73,704],[-43,684],[0,670],[43,684],[73,704],[87,745],[58,758],[0,765],[-58,758]],110,paper,55,silver);
    for(let i=-3;i<=3;i++)
      oval(i*21,114-Math.abs(i)*.75,695+i*i*4.4,21,24,i%2?paper:'#fae4c2');
    cut([[-33,748],[-17,741],[0,739],[17,741],[33,748],[24,735],[10,730],[-10,730],[-24,735]],116,ink);
    for(const s of [-1,1]){
      const whisker:Pair[]=[[0,771],[22,772],[51,755],[69,762],[61,746],[45,740],[26,743],[0,758]];
      cut(whisker.map(([x,z])=>[s*x,z]),122,paper,10,silver);
    }
    stack([[765,13,14,0,116],[772,23,23,0,118],[790,19,21,0,113],[816,8,8,0,99]],'#ed9855',10);

    // Tilt the brim upwards at the front. Two thin skins expose the fluted core.
    const sides=32,tilt=.235;
    stack([[835,197,196],[848,197,196]],russet,sides,tilt);
    stack([[833,198,197],[836,198,197]],straw,sides,tilt);
    stack([[846,198,197],[849,198,197],[872,103,107]],hat,sides,tilt);
    stack([[849,112,112],[927,96,92],[976,73,67],[994,48,46]],hat,18,.13);
    stack([[866,114,115],[902,108,109]],band,18,.215);
    const edge=(t:number,h:number):Point=>{
      const a=t*tau/88,y=Math.sin(a)*197;
      return [Math.cos(a)*198,y,h+y*tilt];
    };
    for(let i=0;i<88;i++){
      face([edge(i,835),edge(i+.5,844),edge(i+.5,847),edge(i,838)],map);
      face([edge(i+.5,844),edge(i+1,835),edge(i+1,838),edge(i+.5,847)],map);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
  geo.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(joint,4));
  geo.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(weights,4,true));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Eight-bit normals suffice for the matte, flat-lit surfaces.
  const normals=geo.getAttribute('normal');
  geo.setAttribute('normal',new THREE.Int8BufferAttribute(
    Int8Array.from(normals.array,x=>Math.round(x*127)),3,true));
  geo.computeBoundingSphere();
  return geo;
}
