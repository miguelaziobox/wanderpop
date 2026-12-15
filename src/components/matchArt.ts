import type {Match,Spot} from './match';
const cream='#fff1cc',pine='#163f36',red='#d55232',blue='#266585';
export const project=(x:number,y:number)=>[350+x*(239+30*y),381+y*296];
export function court(ctx:CanvasRenderingContext2D,tennis:boolean){
  const c=ctx;
  function shape(pts:number[][],color:string,stroke=false,w=3){
    c.beginPath();
    for(const [x,y] of pts)c.lineTo(x,y);
    if(stroke){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
    else {c.closePath();c.fillStyle=color;c.fill()}
  }
  function line(...pts:number[][]){shape(pts.map(([x,y])=>project(x,y)),cream,true)}
  function rect(x:number,y:number,w:number,h:number,col:string){c.fillStyle=col;c.fillRect(x,y,w,h)}
  rect(0,0,700,780,'#739b69');
  for(let i=0;i<23;i++){
    const x=i*33-10,y=30+20*Math.sin(i*37);
    rect(x-3,y,6,36,'#885030');
    shape([[x-25,y],[x-8,y-48],[x+10,y-45],[x+27,y-7],[x+1,y+13]],i%2?'#386855':'#507644');
    shape([[x-25,y],[x-8,y-48],[x+1,y+13]],i%2?'#608452':'#94ad62');
  }
  rect(0,46,700,18,'#bb8351');rect(0,44,700,8,cream);
  for(const s of [-1,1]){
    for(let i=0;i<21;i++){
      const y=82+i*30,x=350+s*(259+i*3);
      rect(x-17,y-14,35,27,'#d7a563');
      rect(x-17,y-14,35,5,'#ffdea6');
      for(const dx of [-9,9]){
        const v=x+dx;
        rect(v-6,y-5,13,13,[cream,blue,red,pine,'#efa634'][(i*7+(dx>0?1:3)+(s>0?1:0))%5]);
        rect(v-5,y-12,10,9,'#e9ad70');rect(v-6,y-14,12,4,'#653828');
      }
    }
    shape([[350+s*222,45],[350+s*294,735]],'#a16a38',true,9);
    shape([[350+s*221,45],[350+s*293,735]],cream,true,5);
  }
  const base=[project(-1.06,-1.06),project(1.06,-1.06),project(1.06,1.06),project(-1.06,1.06)];
  for(let h=15;h>0;h-=3)shape(base.map(([x,y])=>[x,y+h]),h%2?'#a16a45':'#cf995e');
  shape(base,tennis?'#b05238':'#4a7b51');
  for(let i=0;i<12;i++){
    const y=i/6-1;
    shape([project(-1,y),project(1,y),project(1,y+1/6),project(-1,y+1/6)],tennis?(i%2?'#ce6c49':'#d5734c'):(i%2?'#719c55':'#81a95f'));
  }
  line([-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]);
  line([-1,0],[1,0]);
  for(const s of [-1,1]){
    if(tennis){line([s*.79,-1],[s*.79,1]);line([-.79,s*.56],[.79,s*.56])}
    else{
      line([-.57,s],[-.57,.65*s],[.57,.65*s],[.57,s]);
      line([-.32,s],[-.32,.875*s],[.32,.875*s],[.32,s]);
      const [x,y]=project(-.285,s),w=2*(350-x);
      rect(x,y-23,w,24,'#163e345c');
      for(let j=0;j<=16;j++)rect(x+j*w/16,y-23,1,24,cream);
      for(let j=0;j<4;j++)rect(x,y-j*7,w,1,cream);
      rect(x-2,y-26,w+4,5,cream);rect(x-2,y-26,5,26,cream);rect(x+w-3,y-26,5,26,cream);
    }
  }
  if(tennis){
    line([0,-.56],[0,.56]);
    rect(103,358,494,23,'#243b37aa');
    for(let i=104;i<598;i+=7)rect(i,358,1,23,pine);
    rect(103,358,494,4,cream);
    for(const x of [100,596])rect(x,349,7,33,pine);
  }else{
    c.beginPath();c.ellipse(350,381,67,61,0,0,Math.PI*2);c.strokeStyle=cream;c.lineWidth=3;c.stroke();
    rect(346,377,8,8,cream);
  }
  // Dry paper fibres. Draw once into the cached field.
  for(let j=0;j<19000;j++)rect((j*471.34)%700,(Math.sin(j)*9234+9500)%780,1+j%4,1,j%2?'#53311013':'#fff9e516');
}
export function paintMatch(c:CanvasRenderingContext2D,m:Match){
  const tennis=m.sport==='tennis';
  function ellipse(x:number,y:number,w:number,h:number,col:string){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function doll(p:Spot,color:string,who:number){
    const [x,y]=project(p.x,p.y),k=1+p.y*.14;
    c.save();c.translate(x,y);c.scale(k,k);
    ellipse(4,2,21,6,'#31200a4a');
    const card=(x:number,y:number,w:number,h:number,col:string)=>{
      c.fillStyle='#653a21';c.fillRect(x+2,y+2,w,h);c.fillStyle=col;c.fillRect(x,y,w,h);
    };
    if(who===0){
      ellipse(0,0,23,9,'#ffdc62');ellipse(0,0,19,6,pine);
      c.fillStyle='#ffdc62';c.beginPath();c.moveTo(-10,-79);c.lineTo(10,-79);c.lineTo(0,-67);c.fill();
    }
    for(const s of [-1,1]){
      const walk=s*Math.sin(m.clock*12)*2;
      card(s*7-4,-20,8,18+walk,pine);card(s*7-5,-7+walk,11,5,cream);
      card(s*15-4,-37,8,17,'#ffc386');
    }
    card(-13,-40,26,24,color);card(-12,-38,4,21,'#ffffff3b');card(-13,-21,26,4,cream);
    card(-12,-59,24,19,'#ffcd90');card(-13,-63,26,8,'#59352b');
    if(who!==0)for(const s of [-1,1])card(s*5-1,-52,2,3,pine);
    else card(-12,-55,24,12,'#59352b');
    card(-14,-60,28,5,cream);
    if(tennis){
      c.translate(15,-26);c.rotate(.92-1.6*Math.max(0,m.swings[who])/.24);
      card(-2,-18,5,18,pine);ellipse(0,-28,12,17,cream);ellipse(0,-28,9,13,pine);
      for(let i=-6;i<8;i+=4){c.fillStyle='#f9ddaf';c.fillRect(i,-37,1,19);c.fillRect(-8,i-28,16,1)}
    }
    c.restore();
  }
  if(!tennis){doll(m.keepers[0],'#eba333',2);doll(m.keepers[1],'#eba333',2)}
  doll(m.cpu,blue,1);doll(m.you,red,0);
  const b=m.ball,[x,base]=project(b.x+(m.serve&&tennis?.155:0),b.y),r=(tennis?9:13)*(1+b.y*.12),y=base-r-b.z*260;
  ellipse(x+3,base,12,4,'#43261066');
  const g=c.createRadialGradient(x-r*.35,y-r*.42,0,x,y,r);
  g.addColorStop(0,'#fffff8');g.addColorStop(.64,tennis?'#f8f54d':'#fff3df');g.addColorStop(1,tennis?'#a2ac23':'#b39671');
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();c.strokeStyle='#69452b';c.lineWidth=1.5;c.stroke();
  if(!tennis){
    ellipse(x,y,4.7,4.7,pine);
    for(let j=0;j<5;j++)ellipse(x+Math.sin(j*1.257+m.clock*4)*r*.8,y+Math.cos(j*1.257+m.clock*4)*r*.8,3,3,pine);
  }
}
