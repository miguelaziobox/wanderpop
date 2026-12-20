import {masonry} from './masonry';
import {RoomReveal} from './reveal';
import {furnish} from './furnishings';
import {bakeContacts} from './cardStock';
import * as T from 'three';
import {rooms,roomDepth,churchSpan,altarZ,tombX,tombZ,bernard,type Obstacle} from './layout';
import {saintBernard} from './church';
import {Paper,group,figure,stone,ivory,wood,umber,blue,green,gold} from './paper';

const roles=[
 ['mason','mason'],['sculptor','queen','king'],['king','abbot'],['novice','monk'],
 ['abbot','monk','novice'],['scribe','reader'],['novice','monk'],['reader','monk','novice'],
 ['cook','carrier'],['mason','monk']
];
const icons=[
 ['rose','column','altar'],['tomb','tomb','rose','bernard'],['tile','king','charter'],
 ['pool','column','garden'],['book','bench','column'],['book','ink','column'],
 ['bell','window','column'],['pulpit','table','book'],['pot','pool','hood'],['canal','arch','pool']
];

export function buildRoom(p:Paper,id:number){
  const w=rooms[id][3],bounds=roomDepth(id);
  const root=new T.Group(),shell=group(root),past=group(root);
  const blocks:Obstacle[]=[];
  const base=id===6?3:0;
  const block=(x:number,z:number,w:number,d:number)=>blocks.push({x,z,w,d});
  const shade=(x:number,z:number,a:number,b:number)=>p.box(shell,'shade',x,base+.008,z,a,.012,b);
  const reveal=new RoomReveal();
  const {doors,aisle,spring}=masonry(p,id,root,shell,blocks,reveal);
  furnish(p,id,shell,blocks,reveal);
  const details=icons[id].map((kind,i)=>{
    const positions:Record<string,number[]>={
      altar:[0,altarZ-churchSpan],tomb:[i?tombX:-tombX,tombZ],bernard:[bernard.x,bernard.z],tile:[-6.46,2],garden:[-6,-6],
      pulpit:[-8.68,1],pot:[0,3],hood:[0,3],canal:[-2,4],
      pool:id===3?[-6,-14]:id===8?[0,-11]:[4,-6],
      king:[3.1,-.4],bell:[-6,2],table:[6,-2],bench:[6,-2],
      book:id===7?[-6,-6]:id===4?[0,-2.8]:[-5.7,1],ink:[6,-2],charter:[-4.9,-4.8]
    };
    const [x,z]=positions[kind]??[i===1?3.1:-3.1,[2,-2,-6][i]];
    const node=group(root,x,base,z);
    const part=group(node);
    const b=(c:string,u:number,y:number,v:number,a:number,h:number,l:number)=>p.box(node,c,u,y,v,a,h,l);
    const disc=(c:string,y:number,r:number,height:number)=>p.mesh(node,'round',c,0,y,0,r,height,r);
    let focus=1.2,width=1.8,depth=1.4;
    if(kind==='rose'||kind==='window'||kind==='hood'||kind==='arch'){
      if(kind==='rose'){node.position.set(id? w-.4:0,13,id?tombZ:bounds.back-.4);focus=0}
      if(kind==='window'){node.position.set(w-.39,base+3,-2);focus=0}
      if(kind==='hood'){node.position.set(0,6.1,3);focus=0}
      if(kind==='arch'){node.position.set(aisle,4,0);focus=0}
      width=0;
    }else if(kind==='column'){
      node.position.set(Math.sign(x)*aisle,base+spring-.35,[0,0,0,0,3,2.8,1.2][id]??0);
      focus=0;width=0;
    }else if(kind==='garden'){
      node.position.set(-6,.65,-6);width=0;focus=0;
    }else if(kind==='tomb'){
      width=3.45;depth=1.84;
      node.rotation.y=i?-Math.PI/2:Math.PI/2;
      for(const s of [-1,1])for(const t of [-1,0,1]){
        p.mesh(node,'orb',stone,s*.56,.36,t*1.18,.53,.74,.72);
        p.mesh(node,'orb',ivory,s*.76,.5,t*1.18,.45,.43,.48);
        if(i)for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          p.mesh(node,'orb',stone,s*.79,.49+.19*Math.cos(a),t*1.18+.205*Math.sin(a),.21,.2,.17);
        }
        else p.mesh(node,'orb',stone,s*.75,.66,t*1.18,.46,.21,.53);
        for(const k of [-1,1]){
          p.mesh(node,'orb',stone,s*.91,.59,t*1.18+k*.1,.08,.08,.08);
          p.mesh(node,'orb',ivory,s*.84,.14,t*1.18+k*.13,.34,.23,.21);
        }
        p.mesh(node,'orb',i?umber:ivory,s*.99,.47,t*1.18,.1,.09,.13);
      }
      b(ivory,0,.99,0,1.55,.88,3.25);
      for(const s of [-1,1])for(let j=-3;j<=3;j++){
        b(umber,s*.78,1,j*.42,.09,.63,.36);
        p.mesh(node,'flare',ivory,s*.84,.93,j*.42,.17,.4,.21);
        p.mesh(node,'orb',ivory,s*.84,1.18,j*.42,.15,.17,.15);
        p.arch(node,s*.86,1.18,j*.42,.2,.2,.068,Math.PI/2);
        b(stone,s*.87,.93,j*.42+.2,.08,.51,.055);
        p.mesh(node,'finial',ivory,s*.86,1.27,j*.42,.075,.16,.09);
      }
      for(const y of [.57,1.42])b(ivory,0,y,0,1.84,.12,3.4);
      b(stone,0,1.48,0,1.75,.15,3.42);
      const effigy=figure(p,node,i?'king':'queen');
      effigy.root.position.set(0,1.92,1.13);effigy.root.rotation.x=-Math.PI/2;
      const marble=b(ivory,0,1.5,0,.08,.08,.08).material;
      const carved=b(umber,0,1.5,0,.06,.06,.06).material;
      effigy.root.traverse(o=>{
        if(!(o instanceof T.Mesh))return;
        if(o.material.transparent)o.visible=false;
        o.material=o.scale.x<.17||o.material.color.getHexString()===gold.slice(1)?carved:marble;
      });
      for(const s of [-1,1])for(const t of (i?[-1,1]:[-1,0,1])){
        p.mesh(node,'orb',ivory,s*.65,2.04,t*.98,.29,.34,.29);
        p.mesh(node,'flare',ivory,s*.65,1.76,t*.98,.35,.47,.35);
        for(let k=0;k<3;k++)p.mesh(node,'fold',stone,s*(.72+k*.033),1.99,t*(.87-k*.08),.19,.67-k*.1,.17).rotation.set(0,s*1.57,-s*(.22+.25*k));
      }
      for(const s of [-1,1]){
        b('#cba776',0,1,s*1.633,1.42,.8,.035);
        if(i&&s<0){
          for(const r of [.31,.81,.92])p.mesh(node,'ring',ivory,0,1,-1.68,r,r,.81);
          for(const count of [6,12])for(let j=0;j<count;j++){
            const a=j*Math.PI*2/count,r=count===6?.101:.265;
            p.mesh(node,'ring',ivory,r*Math.sin(a),1+r*Math.cos(a),-1.7,r*.56,r*1.02,.45).rotation.z=-a;
          }
        }else if(!i&&s<0){
          b(ivory,0,1,-1.69,.06,.69,.07);
          b(ivory,0,1.17,-1.69,.48,.06,.07);
        }
        for(let j=-3;j<=3;j++){
          if(s<0&&Math.abs(j)<(i?3:2))continue;
          const y=.95+.05*Math.sin(j*2);
          p.mesh(node,'flare',ivory,j*.19,y,s*1.69,.14,.37,.09);
          p.mesh(node,'orb',ivory,j*.19,y+.21,s*1.69,.13,.14,.1);
        }
        for(let j=-4;j<=4;j++){
          p.mesh(node,'pane',stone,s*.93,1.55,j*.36,.16,.17,.04).rotation.set(Math.PI,s*Math.PI/2,0);
        }
      }
      focus=1.7;
    }else if(kind==='canal'){
      node.position.set(-2,.17,4);width=0;focus=0;
      for(let j=0;j<20;j++)p.box(part,'!#96e2dc',.26*Math.sin(j),0,j-10,.22,.02,.08);
    }else if(kind==='pool'&&id===8){
      width=4;depth=4;
      node.scale.set(1.48,.29,1.86);focus=.32;
      b(stone,0,.4,0,2.7,.8,2.12);
      b('#419aa5',0,.81,0,2.4,.04,1.8);
      for(const s of [-1,1]){
        b(ivory,s*1.25,.84,0,.14,.18,2);
        b(ivory,0,.84,s*.94,2.5,.18,.14);
      }
      b(stone,0,.87,-.86,.48,1.74,.44);
      b(umber,0,1.64,-.51,.19,.15,.68);
      p.mesh(part,'round','!#9fe4df',0,1.21,-.24,.1,.79,.1);
    }else if(kind==='pool'){
      width=depth=2.24;
      p.mesh(node,'plinth','profile',0,.23,0,1.42,.46,1.42);
      p.mesh(node,'vase','profile',0,.55,0,2,.56,2);disc('#479fa3',.81,1.98,.05);
      p.mesh(node,'capital','profile',0,1.17,0,.32,.78,.32);
      p.mesh(node,'vase','profile',0,1.55,0,1.11,.26,1.11);
      disc('#66b1b2',1.68,1.09,.025);
      if(id===3){
        disc(stone,.16,1.7,.18);disc(umber,.48,1.52,.07);
        disc(ivory,1.68,1.28,.08);disc('#548e87',1.73,1.14,.04);
        disc(stone,1.86,.19,.28);
        p.mesh(node,'orb',ivory,0,2.05,0,.26,.33,.26);
        for(let k=0;k<16;k++){
          const n=k*Math.PI/8;
          p.mesh(node,'leaf',stone,Math.cos(n)*1.09,.65,Math.sin(n)*1.09,.22,.29,.2);
        }
      }
      for(let j=0;j<9;j++)p.mesh(part,'orb','!#a9eeee',.54*Math.sin(j*.7),1.19,.54*Math.cos(j*.7),.046,.76,.046);
    }else if(kind==='bell'){
      b(wood,0,2.6,0,2.2,.18,.22);
      for(const s of [-1,1])b(wood,s,1.3,0,.17,2.6,.17);
      part.position.y=2.52;
      p.mesh(part,'flare',gold,0,-.6,0,1.1,1.22,1.1);
      p.mesh(part,'round','#8b542f',0,-1.23,0,1.24,.11,1.24);
      for(const h of [-.38,-1.05,-1.16])p.mesh(part,'round','#ffd274',0,h,0,.68-h*.43,.045,.68-h*.43);
      p.mesh(part,'orb',umber,0,-1.3,0,.28,.3,.28);focus=1.9;
    }else if(kind==='king'){
      p.mesh(node,'plinth','profile',0,.17,0,1.34,.34,1.34);
      p.mesh(node,'capital','profile',0,.63,0,1.18,.66,1.18);
      disc(ivory,.97,1.71,.09);
      figure(p,part,'king').root.position.y=1;focus=2.5;
    }else if(kind==='tile'){
      node.rotation.y=Math.PI/2;
      b(blue,0,1.74,0,3.23,2.23,.12);
      p.mesh(part,'mural','cobalt2',0,1.74,.08,3.16,2.15,1);
      focus=1.8;
    }else if(kind==='pulpit'){
      for(let j=0;j<9;j++){
        b(stone,0,(j+1)*.14,1.6-j*.4,1.55,(j+1)*.28,.41);
        b(ivory,0,(j+1)*.28,1.64-j*.4,1.62,.056,.43);
      }
      b(stone,0,2.49,-1.62,1.94,.18,1.31);
      b(ivory,0,3.35,-1.62,2.01,.14,1.35);
      for(let j=-2;j<=2;j++){
        p.mesh(node,'round',stone,j*.43,2.91,-.99,.13,.8,.13);
        p.mesh(node,'capital','profile',j*.43,3.19,-.99,.16,.18,.16);
        if(j<2)p.arch(node,j*.43+.215,3.03,-.99,.21,.23,.083);
      }
      for(const s of [-1,1])for(let j=0;j<3;j++)
        p.mesh(node,'round',ivory,s*.89,2.93,-1.54-j*.31,.18,.85,.18);
      depth=4.62;focus=2.8;
    }else if(kind==='altar'){
      // The physical altar is shared with the eastern end of the church.
      focus=2.53;width=0;
    }else if(kind==='bernard'){
      saintBernard(p,node);
      width=5.96;depth=2.23;focus=3.64;
    }else{
      const y=kind==='bench'?.54:1;
      const lectern=kind==='book'&&id===4;
      if(lectern){
        p.mesh(node,'plinth','profile',0,.15,0,.95,.3,.95);
        disc('#bd8249',.64,.42,.87);
        p.mesh(node,'capital','profile',0,1,0,.9,.41,.9);
        focus=1.47;
      }
      const deskStart=node.children.length;
      b(kind==='pot'?stone:'#ddb078',0,y-.1,0,2,.2,1.16);
      b(kind==='pot'?ivory:'#b47841',0,y-.18,0,2.06,.062,1.2);
      if(!lectern)for(const s of [-1,1])for(const t of [-1,1]){
        p.mesh(node,'round','#b47841',s*.8,y*.42,t*.42,.14,y*.84,.14);
        p.mesh(node,'plinth','profile',s*.8,.08,t*.42,.23,.16,.23);
      }
      if(kind==='pot'){
        p.mesh(node,'orb','#554c45',0,1.46,0,1.27,1.01,1.27);
        disc('#a65933',1.73,1.14,.11);
        disc('#352821',1.808,1.18,.06);
        disc('#c68238',1.84,1.02,.014);
        for(const s of [-1,1]){
          p.mesh(node,'ring','#4d3d30',s*.68,1.63,0,.36,.34,1.21);
          p.mesh(node,'orb',gold,s*.53,1.68,.22,.11,.11,.1);
        }
        part.position.y=1.9;
        p.mesh(part,'round','#34363a',0,0,0,1.18,.08,1.18);
        p.mesh(part,'orb','#a95d39',0,.024,0,1.07,.15,1.07);
        p.mesh(part,'orb',gold,0,.11,0,.23,.17,.23);
        focus=1.8;
      }else if(kind==='ink'){
        disc(blue,1.25,.44,.49);disc(gold,1.49,.47,.06);
        p.mesh(part,'fold',ivory,.13,1.9,0,.3,1.25,.16).rotation.z=-.27;
      }else if(kind==='book'||kind==='charter'){
        b(ivory,.36,1.06,0,.71,.12,.88);
        b('#804332',0,1.017,0,1.53,.031,.98);
        b('#a43b20',.43,1.15,.46,.075,.013,.43);
        // Gilt illuminated A, with the text wrapping around its painted frame.
        b(gold,.213,1.132,-.203,.243,.012,.262);
        b('#953124',.213,1.141,-.203,.214,.009,.233);
        for(const s of [-1,1]){
          p.beam(node,'#ffdc76',[.213,1.155,-.297],[.213+s*.071,1.155,-.114],.021);
          b(ivory,.213+s*.071,1.156,-.114,.051,.011,.014);
        }
        b(gold,.213,1.157,-.179,.092,.012,.018);
        for(let j=0;j<10;j++){
          const x=j<4?.36:.105,z=j*.068-.299;
          const length=(j===9?.47:.62)-x;
          for(let k=0;k<4;k++){
            b(j===0?'#ab4229':blue,x+(k+.5)*length/4,1.133,z,length/4-.013,.012,.017);
          }
        }
        for(const s of [-1,1])b(gold,.36+s*.3,1.13,0,.018,.012,.76);
        part.position.y=1.12;
        p.box(part,ivory,-.36,0,0,.71,.1,.88);
        for(let j=0;j<8;j++)p.box(part,j===0?'#ab4229':blue,-.35,.057,j*.086-.31,j===7?.31:.46,.01,.018);
        for(const s of [-1,1])p.box(part,gold,-.35+s*.292,.057,0,.017,.013,.79);
        if(lectern){
          const top=group(node,0,1.41,0);
          top.rotation.x=.43;
          for(const piece of node.children.slice(deskStart,-1)){
            piece.position.y-=1;
            top.add(piece);
          }
          part.position.set(0,1.41+.12*Math.cos(.43),.12*Math.sin(.43));
          part.rotation.x=.43;
          p.box(top,'#bd8249',0,.03,.55,2,.11,.08);
        }
      }
    }
    if(width){block(x,z,width,depth);shade(x,z,width+.2,depth+.2)}
    if(node.children.length>1||part.children.length)reveal.detail(node);
    // Keep the clickable parent and the animated hinge, batch all fixed relief.
    const relief=group(node);
    for(const child of [...node.children])if(child!==part&&child!==relief)relief.add(child);
    if(relief.children.length)p.batch(relief);
    const target=node.position.clone();target.y+=focus;
    const rest=part.position.clone();
    return {node,part,kind,target,animate(t:number,active:boolean){
      const a=active?Math.sin(t*3):0;
      part.position.copy(rest);
      if(kind==='bell')part.rotation.z=a*.55;
      else if(kind==='pot')part.position.y+=active?.42+a*.24:0;
      else if(kind==='book'||kind==='charter')part.rotation.z=active?-.8+a*.74:0;
      else if(kind==='king'||kind==='tile')part.rotation.y=a*.45;
      else if(kind==='canal')part.position.z=-t%1;
      else if(kind==='pool'&&id===8)part.scale.x=1+.14*Math.sin(t*9);
      else if(kind==='pool')part.rotation.y=t;
      else part.rotation.z=.12*a;
    }};
  });
  // Historical props fold out as the narrative starts.
  for(const s of [-1,1]){
    const stand=group(past,s*2.7,base,-4.5);
    p.mesh(stand,'round',wood,0,.6,0,.14,1.2,.14);
    p.mesh(stand,'round',ivory,0,1.46,0,.15,.54,.15);
    p.mesh(stand,'leaf','!#ffbc47',0,1.84,0,.22,.35,.22);
  }
  if(id===0){
    for(const x of [-4,-2])p.box(past,wood,x,base+4,-2,.15,8,.15);
    for(let k=1;k<=8;k++)p.box(past,umber,-3,k,-2,2,.12,.14);
  }
  if(id===6||id===7||id===8)for(const x of id===8?[-2.8]:[-2.6,2.6]){
    p.box(past,wood,x,base+.43,-.5,1.46,.86,2.5);
    if(id===6)p.box(past,ivory,x,base+.9,-.5,1.4,.15,2.4);
    else for(let j=-1;j<2;j++)p.mesh(past,'orb',id===8?green:gold,x,1,j*.55,.51,.3,.38);
  }
  const cast=roles[id].map(role=>figure(p,past,role));
  const effect=group(past);
  if(id===0){
    p.box(effect,stone,0,0,0,1.28,.78,1);
    for(const s of [-1,1]){
      p.box(effect,wood,s*.49,0,0,.08,.86,1.07);
      p.box(effect,umber,s*.49,3.8,0,.046,7.6,.046);
    }
  }
  if(id===9){
    p.mesh(effect,'orb','!#7beeff',0,0,0,.42,.49,.42);
    p.mesh(effect,'cone','!#7beeff',0,.23,0,.4,.5,.4);
    const wheel=group(past,-2,1.1,-3);
    p.mesh(wheel,'ring',wood,0,0,0,2.2,2.2,2);
    for(let j=0;j<6;j++)p.box(wheel,umber,0,0,0,.1,2.1,.23).rotation.z=j*Math.PI/6;
    wheel.name='wheel';
  }
  if(id===8){
    for(let j=0;j<10;j++)p.mesh(effect,'leaf','!#ffac31',Math.sin(j)*.35,.04,Math.cos(j)*.35,.2,.39,.19);
    for(let i=0;i<8;i++){
      const steam=p.mesh(effect,'orb','!#fff1d2',0,0,0,.18,.22,.21);
      steam.name='steam';
    }
  }
  if(id===4||id===5){
    p.box(past,wood,-.55,.95,.72,1.8,.14,.72);
    for(const side of [-1,1]){
      p.box(past,wood,-.55+side*.69,.45,.72,.14,.9,.57);
      p.box(past,ivory,-.55+side*.24,1.08,.72,.48,.07,.63).rotation.z=side*.09;
    }
  }
  p.batch(shell,reveal);
  const contacts=bakeContacts(id,blocks);
  return {root,doors,details,blocks,past,cast,effect,base,contacts,reveal,dispose(){
    contacts.dispose();
    root.removeFromParent();
    root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()});
  }};
}
