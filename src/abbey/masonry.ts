import * as T from 'three';
import type {RoomReveal} from './reveal';
import {chevet} from './church';
import {rooms,roomDepth,dormStairs,bridgeHeight,portals,type Obstacle} from './layout';
import {Paper,group,figure,stone,ivory,wood,umber,blue,gold} from './paper';

export function masonry(p:Paper,id:number,root:T.Group,shell:T.Group,blocks:Obstacle[],reveal:RoomReveal){
  const [,,,w,,h]=rooms[id],church=id<2,open=id===3||id===9;
  const {front,back,centre,half}=roomDepth(id),d=-front;
  const base=id===6?dormStairs.rise:0,cap=id===6?dormStairs.landing:back;
  const bays=id===0?(cap+d)/6:[0,3,3,0,3,5,10,5][id];
  const block=(x:number,z:number,w:number,d:number)=>blocks.push({x,z,w,d});
  const box=(c:string,x:number,y:number,z:number,a:number,b:number,l:number)=>p.box(shell,c,x,y,z,a,b,l);
  const post=(c:string,x:number,y:number,z:number,r:number,height:number)=>p.mesh(shell,'round',c,x,y,z,r,height,r);
  const shade=(x:number,z:number,a:number,b:number)=>box('shade',x,base+.008,z,a,.012,b);
  const aisle=church?4.5:id===3?16:id===9?11:id===2?3:w/3;
  const spring=church?12.4:id===3?3.2:id===9?4:id===7?7:id===5?3.25:4.15;
  const trim='#bfaa89',chalk='#ede3d2';
  const arch=p.arch.bind(p);
  function pillar(x:number,z:number,height:number,scale=1){
    const r=scale*(church?1.32:id===5?1.22:id===7?.78:.97);
    block(x,z,1.22*r,1.22*r);
    const y=base+height;
    const foot=church?.78:.54,top=church?1.08:.62;
    p.mesh(shell,'plinth','profile',x,base+foot/2,z,r,foot,r);
    p.mesh(shell,'capital','profile',x,y-top/2,z,r,top,r);
    p.mesh(shell,'roll',stone,x,base+height/2,z,.91*r,height-.64,.91*r);
    post(trim,x,y-.02,z,1.37*r,.09);
    if(church||id===4)for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      const u=x+Math.sin(a)*r*.439,v=z+Math.cos(a)*r*.439;
      const size=r*(k%2?.22:.38);
      p.mesh(shell,'roll',k%2?'#d3b88f':ivory,u,base+height/2,v,size,height-.89,size);
      p.mesh(shell,'plinth','profile',u,base+foot*.42,v,size,foot*.84,size);
      p.mesh(shell,'capital','profile',u,y-top*.52,v,size,top*.82,size);
    }
    const trimStart=shell.children.length;
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      const petals=group(shell,x,y-.58*top,z);
      petals.rotation.y=angle;
      p.mesh(petals,'fold',i%2?ivory:'#edc993',0,0,.62*r,.38*r,.83*top,.33*r).rotation.x=.29;
      p.mesh(petals,'ring',ivory,0,.22*top,.81*r,.22*r,.24*r,.91*r);
    }
    reveal.mark(shell,trimStart,x,y-top,z);
  }
  function bay(x:number,z:number,a:number,b:number){
    const y=base+spring,rise=h-y;
    p.mesh(shell,'vault',id===5?'#cbc2ad':chalk,x,y,z,a,rise,b);
    for(const s of [-1,1])arch(shell,x,y,z,Math.hypot(a,b)/2,rise-.14,church?.56:.35,s*Math.atan2(b,a),false,true);
    p.mesh(shell,'plinth','profile',x,h-.29,z,1.04,.49,1.04);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      p.mesh(shell,'fold',ivory,x+.27*Math.sin(a),h-.54,z+.27*Math.cos(a),.31,.53,.23)
        .rotation.set(1.74,a,0,'YXZ');
    }
    p.mesh(shell,'orb','#c78947',x,h-.56,z,.37,.24,.37);
    arch(shell,x,y,z-b/2,a/2,rise,church?.88:.51);
    arch(shell,x-a/2,y,z,b/2,rise,church?.88:.51,Math.PI/2);
  }
  function lancet(parent:T.Group,x:number,y:number,z:number,height:number,size=1){
    const n=group(parent,x,y,z);
    n.scale.x=size;
    const rect=(c:string,u:number,v:number,t:number,a:number,b:number,l:number)=>p.box(n,c,u,v,t,a,b,l);
    rect(trim,0,height*.5,0,2.01,height,.12);
    rect(umber,0,height/2,0,1.39,height,.14);
    rect('!#fff7dd',0,height/2,.08,1.13,height,.06);
    p.mesh(n,'pane','!#fff7dd',0,height-.41,.11,1.13,1.3,.07);
    for(const s of [-1,1]){
      rect(stone,s*.76,height/2,.11,.21,height,.42);
      p.mesh(n,'round',ivory,s*.88,height/2,.32,.14,height,.14);
      p.mesh(n,'capital','profile',s*.88,height-.15,.32,.19,.3,.19);
    }
    for(let i=0;i<height-.65;i+=.65){
      for(const s of [-1,1]){
        p.beam(n,'#bba986',[0,i,.128],[s*.55,i+.325,.128],.019);
        p.beam(n,'#bba986',[s*.55,i+.325,.128],[0,i+.65,.128],.019);
      }
    }
    for(let i=1;i<height;i+=1.3)rect(trim,0,i,.13,1.15,.036,.05);
    rect(trim,0,height/2,.13,.033,height,.04);
    rect(ivory,0,0,.2,1.94,.18,.51);
    rect(umber,0,-.12,.2,2.07,.08,.54);
    rect(stone,0,-.22,.19,2.15,.12,.62);
    arch(n,0,height,.12,.76,1.14,.24);
    arch(n,0,height,.29,.88,1.26,.14);
  }
  function rose(node:T.Group){
    p.mesh(node,'round','!#fafffa',0,0,0,5,.12,5).rotation.x=Math.PI/2;
    for(let i=0;i<16;i++){
      const petal=group(node);petal.rotation.z=i*Math.PI/8;
      p.mesh(petal,'ring',trim,0,1.19,.13,.58,1.52,1.25);
      p.mesh(petal,'orb',i%2?'!#c8dedd':'!#fff0c8',0,1.25,.08,.52,1.44,.05);
      p.mesh(petal,'ring',stone,0,2.04,.17,.81,.81,1.42);
      for(let j=0;j<4;j++){
        const angle=j*Math.PI/2;
        p.mesh(petal,'ring',trim,.15*Math.cos(angle),2.04+.15*Math.sin(angle),.19,.33,.33,.62);
      }
    }
    for(const r of [1,1.27,5.2,5.8,6.31])p.mesh(node,'ring',r===5.8?umber:ivory,0,0,.12,r,r,2.4);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      p.mesh(node,'orb',stone,2.61*Math.cos(a),2.61*Math.sin(a),.24,.12,.12,.09);
    }
  }
  const clay=id===6||id===7||id===5||id===2;
  const palette=clay?['#b97651','#bd7c5a','#b07152','#c4835f']:['#ceae85','#d9c29f','#e6ceac','#d7b893'];
  box(trim,0,base-.17,(cap-d)/2,2*w,.3,d+cap);
  const rows=clay?(cap+d)*2:Math.ceil((cap+d)/1.34),cols=Math.ceil(2*w/(clay?.84:2.24));
  const a=2*w/cols,b=(cap+d)/rows;
  for(let j=0;j<rows;j++)for(let i=0;i<=cols;i++){
    const offset=clay||open?0:[0,.48,.19,.68][j%4];
    const left=Math.max(-w,-w+(i-offset)*a),right=Math.min(w,-w+(i+1-offset)*a);
    if(right-left<.02)continue;
    const x=(left+right)/2,z=-d+(j+.5)*b;
    if(open&&Math.abs(x)<aisle-1&&Math.abs(z)<d-6&&Math.abs(x)>2&&Math.abs(z)>2)continue;
    const tone=Math.floor(2*Math.sin(i*12+j*4.9)+2);
    box(palette[tone%4],x,base-.055,z,right-left-.012,.106,b-.012);
  }
  if(id===6){
    const {bottom,top,steps}=dormStairs;
    const run=(bottom-top)/steps,tread=run+.012;
    for(let i=0;i<=steps;i++)box(i%2?stone:ivory,0,base*i/steps-.1,bottom-i*run,4,.2,tread);
    const edge=top-tread/2,foot=bottom+tread/2;
    box(ivory,0,base/2,(cap+edge)/2,4,base,edge-cap);
    box(stone,0,-.12,(foot+back)/2,4,.24,back-foot);
    for(const s of [-1,1]){
      box(stone,s*6,1.5,26,8,3,8);
      p.beam(shell,wood,[s*1.85,1,bottom],[s*1.85,base+1,top],.13);
      for(let k=0;k<=steps;k+=3)box(wood,s*1.85,.5+k*base/steps,bottom-k*run,.1,1,.1);
    }
  }

  const links=portals(id);
  const doors=links.map(link=>{
    const {x,z,dx,dz,to}=link;
    const y=id===6&&dz===1?0:base;
    const frame=group(root,x,y,z);
    frame.rotation.y=Math.atan2(-dx,-dz);
    const clear=id===0&&to===1||id===1&&to===0;
    const leaves:T.Group[]=[];
    if(!clear){
      for(const side of [-1,1]){
        const leaf=group(frame,side*1.6,0,0);
        for(let i=0;i<6;i++)p.box(leaf,i%2?wood:'#754730',-side*(i+.5)*.266,2,0,.26,4,.18);
      for(const height of [.45,3.52]){
        p.box(leaf,'#483732',-side*.8,height,.1,1.52,.14,.08);
        for(let i=0;i<6;i++)p.mesh(leaf,'orb','#cda572',-side*(i+.5)*.266,height,.155,.069,.069,.05);
      }
      for(const y of [1.12,2.58]){
        p.box(leaf,'#552f24',-side*.8,y,.098,1.26,1.07,.052);
        p.box(leaf,'#935434',-side*.8,y,.135,1.15,.97,.043);
      }
        p.mesh(leaf,'ring',gold,-side*1.31,1.84,.17,.3,.3,.4);
        leaves.push(leaf);
      }
    }
    return {link,leaves,target:new T.Vector3(x-dx*.5,y+3,z-dz*.5)};
  });
  // Each wall is split at real openings. Work in a local frame facing the room.
  for(let face=0;face<4;face++){
    if(church&&face===0)continue;
    const dx=[0,-1,0,1][face],dz=[-1,0,1,0][face],span=dx?(id===1?7:half):w;
    const mid=id===1&&dx?7:centre;
    const wall=group(shell,dx*w,0,mid+dz*half);wall.rotation.y=face*Math.PI/2;
    const wallBox=(c:string,x:number,y:number,z:number,a:number,b:number,l:number)=>p.box(wall,c,x,y,z,a,b,l);
    const holes=links.filter(q=>q.dx===dx&&q.dz===dz).map(q=>({
      x:-dz*q.x+dx*(q.z-mid),y:id===6&&dz===1?0:base,
      clear:id===0&&q.to===1||id===1&&q.to===0,to:q.to
    })).sort((a,b)=>a.x-b.x);
    function fill(lo:number,hi:number){
      if(hi-lo<.01)return;
      const x=(lo+hi)/2;
      wallBox(id===8?'tiles':open?'#a69986':ivory,x,h/2,-.18,hi-lo,h,.48);
      wallBox(stone,x,base+.31,.08,hi-lo,.62,.22);
      if(id===2)wallBox('#e1e7e5',x,1.62,.08,hi-lo,2.51,.19);
      if(id===8||id===2)for(const y of [.65,2.86,3.02])wallBox(blue,x,y,.21,hi-lo,.07,.07);
      if(open){
        wallBox('#726557',x,8.48,.08,hi-lo,4,.09);
        for(let u=lo+1.7;u<hi-1;u+=4){
          wallBox('#574d44',u,2.66,.08,1.66,2.64,.12);
          for(const s of [-1,1])wallBox(stone,u+s*.9,2.66,.15,.16,2.98,.16);
          for(const y of [1.22,4.06])wallBox(stone,u,y,.15,2,.19,.16);
        }
      }
    }
    let from=-span;
    for(const hole of holes){
      const {x,y,clear,to}=hole,r=clear?rooms[0][3]:1.6,top=clear?h:4+y;
      fill(from,x-r);from=x+r;
      if(clear)continue;
      wallBox(ivory,x,(top+h)/2,-.18,2*r,h-top,.48);
      for(let i=0;i<(to===4||id===4?3:1);i++){
        for(const s of [-1,1])wallBox(stone,x+s*(1.72+i*.26),y+2,.16+i*.1,.26,4,.44);
        arch(wall,x,top,.16+i*.1,1.71+i*.26,1.67+i*.26,.29);
      }
      wallBox(stone,x,y-.12,-2.6,2*r,.24,5.32);
      for(const s of [-1,1])wallBox(ivory,x+s*(r+.18),top/2,-2.6,.32,top,5.3);
      wallBox('!#fff6dc',x,top/2,-5.24,2*r,top,.1);
    }
    fill(from,span);
    if(!open&&id!==8&&id!==1){
      wallBox(trim,0,base+spring-.08,.09,span*2,.12,.22);
      wallBox(stone,0,base+spring+.04,.07,span*2,.14,.28);
      if(dx){
        const step=(d+cap)/bays;
        for(let j=1;j<bays;j++){
          const x=dx*(front+j*step-centre);
          if(holes.some(o=>Math.abs(o.x-x)<2.13))continue;
          const full=church||id===5;
          const len=full?spring:1.04;
          p.mesh(wall,'round',stone,x,base+spring-len/2,.08,.69,len,.69);
          p.mesh(wall,'capital','profile',x,base+spring-.3,.14,.81,.6,.81);
          p.mesh(wall,'plinth','profile',x,base+spring-len+.18,.11,.71,.36,.71);
        }
      }else if(church){
        for(const x of [-4.5,4.5]){
          p.mesh(wall,'round',stone,x,spring/2,.08,.72,spring,.72);
          p.mesh(wall,'capital','profile',x,spring-.46,.1,.86,.92,.86);
        }
      }
    }
    if(id===0&&face===2||id===1&&face===3)rose(group(wall,0,13,.29));
    if(open||id===2)continue;
    if(id===0&&face===2||id===1&&face===3)continue;
    const n=Math.max(2,Math.round(2*span/(church?6:5)));
    for(let j=0;j<n;j++){
      const x=-span+(j+.5)*2*span/n;
      if(holes.some(o=>Math.abs(o.x-x)<(o.clear?12:2.8)))continue;
      if(id===4&&dx||id===7&&dx<0)continue;
      const y=id===8?8:church?5.8:base+1.6;
      lancet(wall,x,y,.17,church?8.2:id===8?5:h-y-2.2,church?1.18:.91);
    }
  }

  if(id===1){
    // Keep the crossing and both transverse sightlines entirely open.
    const xs=[-w,-18.68,-11,-aisle,aisle,11,18.68,w];
    for(let i=1;i<xs.length;i++){
      const x=xs[i],left=xs[i-1];
      bay((left+x)/2,7,x-left,14);
      if(x<w){
        pillar(x,0,spring);
        pillar(x,14,spring);
      }
      if(Math.abs((x+left)/2)>11)arch(shell,(left+x)/2,spring,14,(x-left)/2,h-spring,.81);
    }
  }else if(id===2){
    p.mesh(shell,'barrel',chalk,0,5.96,0,2*w,h-5.96,2*d);
    for(let i=-2;i<=2;i++)arch(shell,0,5.96,i*4,w,h-6,.38,0,true);
  }else if(!open&&id!==8){
    const xs=[-w,-aisle,aisle,w];
    const step=(d+cap)/bays;
    for(let i=0;i<bays;i++){
      const z=-d+i*step;
      for(let j=1;j<xs.length;j++){
        const x=xs[j];
        bay((xs[j-1]+x)/2,z+step/2,x-xs[j-1],step);
        if(i&&j<xs.length-1)pillar(x,z,spring);
      }
    }
    if(id===6){
      box(chalk,0,h,26,20,.14,8);
      arch(shell,0,base+spring,22,aisle,h-base-spring,.4);
    }
  }

  if(id===1)chevet(p,shell,blocks,reveal,lancet);
  if(id===0){
    for(const s of [-1,1])for(let j=0;j<15;j++){
      const start=shell.children.length;
      const z=16-j*2;
      const x=s*2.48;
      const walnut=j%3===0?'#ce9356':'#bb8045';
      box(walnut,x,.52,z,2.77,.11,.63);
      box('#a36537',x,.86,z+.29,2.77,.5,.1);
      box('#e9b879',x,1.14,z+.29,2.8,.07,.17);
      box('#b57948',x,.63,z+.35,2.66,.047,.045);
      for(const offset of [-.85,0,.85]){
        box('#8e592f',x+offset,.87,z+.349,.77,.34,.026);
        box(walnut,x+offset,.87,z+.368,.705,.274,.021);
      }
      block(x,z,2.77,.7);
      for(const dx of [-1.31,1.31]){
        const end=p.mesh(shell,'pew',walnut,x+dx,0,z,.74,1.18,.15);
        end.rotation.y=-Math.PI/2;
        p.mesh(shell,'orb','#d19a58',x+dx,1.12,z+.27,.14,.14,.14);
      }
      reveal.mark(shell,start,x,0,z);
    }
  }
  if(id===2){
    // Raised terracotta kings above a continuous blue and white narrative dado.
    for(const s of [-1,1])for(let k=0;k<6;k++){
      const z=-8.2+k*3.25;
      if(s>0&&Math.abs(z+6)<2.6)continue;
      const panel=group(shell,s*(w-.24),0,z);panel.rotation.y=-s*Math.PI/2;
      p.mesh(panel,'mural','cobalt'+(k+(s>0?1:0))%3,0,1.75,.05,3.24,2.18,1);
      p.mesh(panel,'pane','!#fff6dd',1.6,3.34,.01,.94,2.27,.13);
      arch(panel,1.6,4.91,.12,.51,.73,.15,0,true);
      p.box(panel,umber,1.6,4.16,.11,.04,1.77,.04);
      p.box(panel,umber,1.6,4.38,.11,.93,.04,.04);
      p.mesh(panel,'capital','profile',0,2.94,.37,1.03,.61,.89);
      p.box(panel,ivory,0,3.21,.34,1.38,.1,1);
      p.mesh(panel,'pane','#bda37f',0,3.1,.01,1.65,3,.14);
      p.mesh(panel,'pane','#897053',0,3.1,.12,1.41,2.77,.14);
      const statue=figure(p,panel,'king');statue.root.position.set(0,3.21,.47);
      statue.root.scale.setScalar(1.09);
      p.mesh(panel,'orb',ivory,-.34,4.24,.86,.54,.73,.14);
      p.mesh(panel,'orb','#a55636',-.34,4.24,.91,.45,.62,.09);
      for(let j=-1;j<=1;j++)p.mesh(panel,'orb',gold,-.34+j*.12,4.24,.96,.08,.11,.03);
      reveal.mark(shell,shell.children.length-1,panel.position.x,0,z);
    }
    const tableauStart=shell.children.length;
    for(let i=-1;i<=1;i++){
      box(stone,i*1.53,.91,-9,1.56,1.82,1.45);
      box(ivory,i*1.53,1.74,-9,1.61,.14,1.58);
      p.mesh(shell,'mural','cobalt'+(i+1),i*1.53,.92,-8.24,1.53,1.36,1);
      figure(p,shell,i?'abbot':'king').root.position.set(i*1.53,1.81,-9);
    }
    block(0,-9,4.68,1.45);
    reveal.mark(shell,tableauStart,0,0,-9);
    arch(shell,0,3.01,-9.41,2.96,2.36,.42,0,true);
    arch(shell,0,3.01,-9.41,3.34,2.67,.24,0,true);
    for(const x of [-3,3]){
      post(stone,x,1.5,-9.41,.4,3);
      p.mesh(shell,'capital','profile',x,2.85,-9.41,.54,.42,.54);
    }
    for(let j=0;j<4;j++)box(j%2?ivory:umber,0,.01+j*.004,0,5-j,.006,5-j).rotation.y=Math.PI/4;
  }
  if(id===4||id===5||id===7){
    for(const s of [-1,1]){
      if(id===5)continue;
      box(stone,s*(w-.54),.28,0,.92,.56,d*2);
      block(s*(w-.54),0,.92,d*2);
      if(id===4)for(let k=-2;k<=2;k++){
        const start=shell.children.length;
        const statue=figure(p,shell,'abbot');
        statue.root.position.set(s*(w-.66),1.04,k*3.27);
        statue.root.rotation.y=-s*Math.PI/2;
        const plinth=box(ivory,s*(w-.66),.76,k*3.27,1.16,.52,1.14);
        statue.root.traverse(o=>{if(o instanceof T.Mesh)o.material=plinth.material});
        reveal.mark(shell,start,plinth.position.x,.56,k*3.27);
      }
    }
    if(id===7){
      for(let j=0;j<6;j++){
        const z=4-j*1.4;
        const top=3.4+j*.42;
        post(stone,-9.41,top/2,z,.24,top);
        p.mesh(shell,'capital','profile',-9.41,top-.13,z,.32,.28,.32);
        if(j<5){
          arch(shell,-9.41,top,z-.7,.7,.82,.22,Math.PI/2,true);
          p.mesh(shell,'pane','#b4a58c',-10.74,.5,z-.7,1.32,top+.32,.1).rotation.y=Math.PI/2;
        }
      }
    }
  }
  if(id===8){
    // The iron frame has two rows of four posts, no Gothic piers inside the kitchen.
    const z=3;
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const x=s*1.82,t=z-3.9+i*2.6;
      post('#403b36',x,1.68,t,.23,3.36);block(x,t,.38,.38);
      for(const y of [.2,3.19])post('#635447',x,y,t,.41,.38);
    }
    for(const s of [-1,1]){
      box('#524d45',s*1.94,3.4,z,.46,.32,8.51);
      box('tiles',s*2.08,3.79,z,.53,.55,8.75);
      box('#524d45',0,3.4,z+s*4.02,4.44,.32,.5);
      box('tiles',0,3.79,z+s*4.09,4.69,.55,.57);
      for(const y of [3.58,3.97]){
        box(blue,s*2.35,y,z,.04,.055,8.78);
        box(blue,0,y,z+s*4.38,4.72,.055,.04);
      }
    }
    p.mesh(shell,'hood','tiles',0,7.52,z,4.69,7,8.75);
    // Inside the flue the soot-darkened surface faces the hearth.
    p.mesh(shell,'hood','soot',0,7.52,z,4.63,7,8.68);
    box('tiles',0,14,z,1.87,6,3.47);
    box('tiles',0,h,0,2*w,.22,2*d);
    shade(0,z,4.81,8.85);
    box('#72685e',0,.08,z,3.7,.16,7.78);
    for(let i=-5;i<=5;i++)box('#3b3833',i*.26,.17,z,.08,.04,6.93);
    box(stone,0,.62,-3.6,3.7,1.24,2.28);block(0,-3.6,3.7,2.28);
    box(ivory,0,1.27,-3.6,3.98,.16,2.5);
    for(let j=0;j<7;j++){
      const start=shell.children.length;
      const z=-9+j*3;
      box(ivory,-4.43,.54,z,1.12,1.08,2.52);block(-4.43,z,1.12,2.52);
      box('#708e89',-4.33,1.1,z,.8,.05,2.12);
      p.mesh(shell,'ring',umber,-4.75,1.92,z,.74,.85,.76).rotation.y=Math.PI/2;
      p.mesh(shell,'orb',stone,-4.68,1.92,z,.42,.64,.54);
      for(const s of [-1,1])p.mesh(shell,'orb',trim,-4.52,2,z+s*.11,.1,.1,.1);
      p.mesh(shell,'round','#a47549',-4.39,1.81,z,.11,.48,.11).rotation.z=Math.PI/2;
      p.mesh(shell,'orb','#684932',-4.16,1.81,z,.065,.16,.16);
      reveal.mark(shell,start,-4.43,0,z);
    }
    for(const t of [-1,5]){
      box('#383633',4.7,1.35,t,.24,2.7,3.68);
      box(stone,4.45,3.1,t,1.09,.73,4.18);
      box(umber,4.42,3.49,t,1.32,.12,4.37);
      box(ivory,4.46,3.64,t,1.4,.18,4.48);
      for(let j=-5;j<=5;j++)box('#453a30',4.26,.22,t+j*.25,.99,.08,.08);
      for(const s of [-1,1])box(stone,4.57,1.42,t+s*1.94,.76,2.84,.46);
    }
  }

  if(open){
    const medieval=id===3,depth=d-6;
    for(let side=0;side<4;side++){
      const lateral=side%2!==0,half=lateral?depth:aisle,dist=lateral?aisle:depth;
      const frame=group(shell);frame.rotation.y=side*Math.PI/2;
      const count=medieval?7:lateral?7:5,step=2*half/count;
      const beam=(c:string,x:number,y:number,z:number,a:number,b:number,l:number)=>p.box(frame,c,x,y,z,a,b,l);
      const column=(x:number,y:number,z:number,r:number,height:number)=>p.mesh(frame,'round',stone,x,y,z,r,height,r);
      beam(ivory,0,6.12,-dist-2.85,half*2+6,.46,6.1);
      beam('#b45134',0,medieval?10.6:13.9,-dist-2.85,half*2+6,.31,6.56).rotation.x=.17;
      beam(stone,0,6.57,-dist,half*2,.99,.63);
      if(!medieval)beam('#f4eddd',0,10.43,-dist-.1,half*2,6.96,.6);
      for(let j=0;j<count;j++){
        const x=-half+step*j,mid=x+step/2;
        p.mesh(frame,'roll',ivory,x,spring/2,-dist,.74,spring,.74);
        p.mesh(frame,'plinth','profile',x,.31,-dist,.94,.62,.94);
        p.mesh(frame,'capital','profile',x,spring-.31,-dist,.92,.62,.92);
        beam(stone,x,(spring+6)/2,-dist,.63,6-spring,.74);
        beam('shade',mid,.018,-dist-2.94,step,.008,5.86);
        const point=new T.Vector3(x,0,-dist).applyQuaternion(frame.quaternion);
        block(point.x,point.z,.85,.85);
        beam(ivory,x,spring,-dist,1.14,.16,1.09);
        arch(frame,mid,spring,-dist,step/2,medieval?2.54:1.88,.54,0,!medieval);
        arch(frame,mid,spring,-dist+.19,step/2-.23,medieval?2.31:1.65,.21,0,!medieval);
        if(medieval){
          p.mesh(frame,'ring',ivory,mid,4.36,-dist,1.38,1.38,2.4);
          for(let t=0;t<3;t++){
            const a=t*Math.PI*2/3;
            p.mesh(frame,'ring',stone,mid+.32*Math.sin(a),4.36+.32*Math.cos(a),-dist,.69,.69,1.71);
          }
          for(let k=0;k<3;k++){
            const t=x+step*k/3;
            if(k){
              const shaft=new T.Vector3(t,0,-dist).applyQuaternion(frame.quaternion);
              block(shaft.x,shaft.z,.38,.38);
            }
            if(k)for(const s of [-1,1]){
              column(t,1.44,-dist+s*.15,.22,2.88);
              column(t,2.86,-dist+s*.15,.38,.26);
            }
            arch(frame,t+step/6,2.91,-dist,step/6,.93,.19);
          }
          for(const u of [x,mid]){
            column(u,8.35,-dist,.36,3.54);
            beam(stone,u,8.94,-dist,.52,.21,.6);
            arch(frame,u+step/4,9,-dist,step/4,1.04,.22,0,true);
          }
          p.mesh(frame,'vault',chalk,mid,3.34,-dist-3,step,2.59,6);
        }else{
          for(const y of [8.52,11.86]){
            beam(umber,mid,y,-dist+.23,1.85,2.4,.33);
            beam('#324a4f',mid,y,-dist+.43,1.5,2,.1);
            beam(ivory,mid,y,-dist+.52,.09,2,.1);
            beam(ivory,mid,y,-dist+.52,1.5,.1,.1);
            beam(stone,mid,y-1.11,-dist+.34,2.16,.22,.71);
          }
        }
      }
    }
    if(medieval){
      for(const s of [-1,1])for(const t of [-1,1]){
        const x=s*8,z=t*6.3;
        box('#829653',x,.04,z,12,.16,9);block(x,z,12,9);
        for(const m of [-1,1]){
          box('#738c45',x+5.73*m,.23,z,.51,.46,9);
          box('#738c45',x,.23,z+4.23*m,12,.46,.51);
          for(let j=0;j<39;j++){
            const u=j*.303-5.73;
            const height=.46+.23*Math.sin(j*2.7);
            for(const across of [true,false]){
              if(!across&&Math.abs(u)>4.22)continue;
              const hedge=p.mesh(shell,'fold',j%3?'#718e48':'#a0ae55',x+(across?u:5.73*m),.44,z+(across?4.23*m:u),.47,height,.36);
              hedge.rotation.set(.44,(across?0:Math.PI/2)+(j%2?Math.PI:0),Math.sin(j)*.41,'YXZ');
            }
          }
        }
        for(const dx of [-3,3])for(const dz of [-2,2]){
          const start=shell.children.length;
          post(wood,x+dx,1.4,z+dz,.26,2.8);
          p.mesh(shell,'orb','#426847',x+dx,2.61,z+dz,2.17,2.24,2.17);
          for(let i=0;i<88;i++){
            const a=i*2.4,lat=i/88*1.92-.93;
            const r=1.14*Math.sqrt(1-lat*lat);
            const u=x+dx+r*Math.sin(a),v=z+dz+r*Math.cos(a);
            const leaf=p.mesh(shell,'fold',['#3f7042','#73964d','#608749','#92aa59'][i%4],u,2.61+lat*1.23,v,.68,.98,.62);
            leaf.rotation.set(-.42*lat,a,Math.sin(i)*.83,'YXZ');
            if(i%7===0)p.mesh(shell,'orb','#ed8e2c',u+.16*Math.sin(a),2.61+lat*1.2,v+.16*Math.cos(a),.31,.32,.31);
          }
          reveal.mark(shell,start,x+dx,0,z+dz);
        }
      }
      // Lavabo projects into the garth opposite the refectory.
      const pavilion=group(shell,-6,0,-14);
      p.mesh(pavilion,'cone','#b9593b',0,5.68,0,7.56,2,7.56);
      p.mesh(pavilion,'round',ivory,0,4.71,0,7.29,.21,7.29);
      p.mesh(pavilion,'round','#c18852',0,4.83,0,7.51,.1,7.51);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3,x=3.12*Math.sin(a),z=3.12*Math.cos(a);
        p.mesh(pavilion,'round',ivory,x,2.32,z,.48,4.64,.48);
        p.mesh(pavilion,'plinth','profile',x,.26,z,.73,.52,.73);
        p.mesh(pavilion,'capital','profile',x,2.99,z,.7,.62,.7);
        arch(pavilion,2.7*Math.sin(a+Math.PI/6),3.04,2.7*Math.cos(a+Math.PI/6),1.56,1.52,.29,a+Math.PI/6);
        block(x-6,z-14,.5,.5);
      }
    }else{
      box('#68bfc6',-2,.035,0,1.87,.08,34);
      for(const x of [-3,-1])for(let i=0;i<20;i++){
        const z=-16.15+i*1.7;
        if(Math.abs(z)<1.3)continue;
        box(stone,x,.15,z,.22,.3,1.68);
        box(ivory,x,.31,z,.29,.06,1.68);
      }
      for(const z of [-9.15,9.15])block(-2,z,2.1,15.7);
      for(let j=-8;j<=8;j++){
        const x=-2+j*.25,y=bridgeHeight(x)-.08;
        const slab=box(ivory,x,y,0,.258,.16,2.63);
        slab.rotation.z=-j*.048;
        for(const s of [-1,1]){
          box(stone,x,y+.19,s*1.28,.26,.28,.22).rotation.z=slab.rotation.z;
          box('#ebd1a5',x,y+.36,s*1.28,.26,.09,.28).rotation.z=slab.rotation.z;
        }
      }
      for(let j=0;j<94;j++){
        const z=j*.35-16.5;
        p.mesh(shell,'orb',j%3?'#7fc1bd':'#b0d7c8',-2+.53*Math.cos(j*2.7),.079,z,.64,.018,.062);
        if(j%9===1)p.mesh(shell,'fold','#e4bc4c',-2+.4*Math.cos(j),.105,z,.22,.46,.14).rotation.set(Math.PI/2,0,j);
      }
      for(const x of [-7,6])for(const z of [-8,8]){
        box('#9aa568',x,.05,z,5,.12,12);
        const start=shell.children.length;
        post(wood,x,1.3,z,.29,2.6);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          p.mesh(shell,'pane',i%2?'#435f40':'#566f46',x,.86,z,1.6,5.45,.16).rotation.y=a+.29;
          for(let j=0;j<6;j++){
            const r=1-j*.12;
            p.mesh(shell,'fold',j%2?'#69864d':'#53734a',x+Math.sin(a)*r,1.62+j*.72,z+Math.cos(a)*r,.95*r,1.69,.55).rotation.set(-.39,a,.14,'YXZ');
          }
        }
        block(x,z,2,2);
        reveal.mark(shell,start,x,0,z);
      }
    }
  }
  return {doors,aisle,spring};
}
