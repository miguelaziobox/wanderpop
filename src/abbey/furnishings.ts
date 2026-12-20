import type {Group} from 'three';
import {group,Paper,ivory,wood,blue,gold} from './paper';
import type {RoomReveal} from './reveal';
import {tombX,tombZ,type Obstacle} from './layout';

const birch='#e7b77d',oak='#b97c45',copper='#bb6337',ink='#453633';

// Each assemblage has a local origin on its supporting surface. The same
// bindings drive a desk with all its pages or a pot suspended from a hook.
export function furnish(p:Paper,id:number,shell:Group,blocks:Obstacle[],reveal:RoomReveal){
  const base=id===6?3:0;
  function item(x:number,y:number,z:number,w=0,d=0){
    const first=shell.children.length;
    const g=group(shell,x,base+y,z);
    if(w)blocks.push({x,z,w,d});
    return {g,fold:()=>reveal.mark(shell,first,x,base+y,z)};
  }
  function trestle(g:Group,length:number,width:number,h:number){
    for(const s of [-1,1]){
      const z=s*(length*.5-.24);
      p.box(g,oak,0,.1,z,width,.17,.19);
      for(const k of [-1,1])p.beam(g,oak,[k*width*.38,.12,z],[k*width*.21,h-.1,z],.16);
      p.box(g,birch,0,h-.19,z,width,.12,.19);
    }
    p.box(g,wood,0,.29,0,.11,.13,length-.15);
    p.box(g,oak,0,h-.1,0,width,.12,length);
    for(let i=-1;i<=1;i++)p.box(g,birch,i*width/3,h-.026,0,width/3-.01,.063,length);
  }
  function jug(g:Group,x:number,y:number,z:number,c:string){
    p.mesh(g,'orb',c,x,y+.27,z,.51,.55,.51);
    p.mesh(g,'flare',c,x,y+.5,z,.34,.22,.34);
    p.mesh(g,'round',c,x,y+.62,z,.27,.055,.27);
    p.mesh(g,'round',ink,x,y+.65,z,.2,.012,.2);
    p.mesh(g,'ring',c,x+.23,y+.38,z,.28,.35,1);
    p.mesh(g,'round',birch,x,y+.32,z,.516,.046,.516);
  }
  function loaf(g:Group,x:number,y:number,z:number){
    p.mesh(g,'orb','#dc9242',x,y+.12,z,.54,.27,.4);
    for(let i=-1;i<=1;i++)p.mesh(g,'orb','#f6cd87',x+i*.108,y+.245-i*i*.021,z,.043,.027,.175).rotation.y=.49;
  }
  function book(g:Group,x:number,y:number,z:number){
    const stand=group(g,x,y,z);
    stand.rotation.x=.39;
    p.box(stand,oak,0,-.045,0,1.52,.12,.95);
    p.box(stand,birch,0,.05,.47,1.56,.19,.09);
    p.box(stand,copper,0,.036,0,1.33,.039,.84);
    for(const s of [-1,1]){
      const page=group(stand,s*.31,.11);
      page.rotation.z=s*.12;
      p.box(page,ivory,0,0,0,.62,.096,.78);
      for(const k of [-1,1]){
        p.box(page,blue,.269*k,.055,0,.018,.009,.73);
        p.box(page,gold,0,.055,k*.35,.56,.01,.024);
      }
      p.box(page,blue,-.116,.057,-.19,.21,.012,.21);
      p.mesh(page,'ring',gold,-.116,.066,-.19,.16,.16,.24).rotation.x=-Math.PI/2;
      for(let j=0;j<10;j++)p.box(page,j%4?ink:copper,j<4?.12:0,.056,-.27+j*.061,j<4?.17:.417,.011,.014);
    }
    p.box(stand,copper,0,.12,.45,.05,.017,.48);
  }
  if(id===1){
    // Gilt votive lights beside the two tombs, beyond the walking aisle.
    for(const x of [-tombX,tombX])for(const s of [-1,1]){
      const {g,fold}=item(x+s*1.54,0,tombZ-1.62,.39,.39);
      p.mesh(g,'plinth','profile',0,.12,0,.43,.24,.43);
      p.mesh(g,'round',oak,0,.68,0,.085,1.02,.085);
      p.mesh(g,'vase','profile',0,1.23,0,.45,.23,.45);
      p.mesh(g,'round',ivory,0,1.54,0,.19,.47,.19);
      p.mesh(g,'fold','!#ffb13a',0,1.91,0,.17,.32,.13);
      fold();
    }
  }
  if(id===3||id===9){
    for(const x of id===3?[-12,-4,4,12]:[-7,6])for(const sign of [-1,1]){
      const {g,fold}=item(x,.12,sign*(id===3?3.15:4.1));
      for(let j=0;j<9;j++){
        const angle=j*2.4,r=j%2?.63:.36;
        p.mesh(g,'fold',j%3?'#88a648':'#b3be5b',r*Math.sin(angle),.26,r*Math.cos(angle),.48,.91,.42)
          .rotation.set(.6,angle,.24,'YXZ');
        const flower=group(g,.5*Math.sin(angle),.6+.12*Math.cos(j),.5*Math.cos(angle));
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4;
          p.mesh(flower,'fold',j%3?ivory:'#ffd46e',.095*Math.sin(a),0,.095*Math.cos(a),.12,.21,.19)
            .rotation.set(1.23,a,0,'YXZ');
        }
        p.mesh(flower,'orb',gold,0,.032,0,.13,.11,.13);
      }
      fold();
    }
  }
  if(id===5){
    for(const s of [-1,1]){
      const shelf=item(s*9.39,0,s>0?7:4,1.04,3.8);
      const {g}=shelf;
      g.rotation.y=-s*Math.PI/2;
      p.box(g,wood,0,1.52,-.38,3.6,3,.12);
      for(const j of [-1,0,1])p.box(g,oak,j*1.78,1.52,0,.13,3,.85);
      for(let j=0;j<=4;j++){
        const y=.18+.715*j;
        p.box(g,birch,0,y,0,3.78,.11,.92);
        if(j===4)break;
        for(let i=0;i<16;i++){
          const x=(i-7.5)*.212,h=.46+.11*Math.sin(i*31+j);
          if((j===2&&i<6)||(j===0&&i>9)){
            for(let k=0;k<2;k++){
              const roll=group(g,x,y+.16+k*.212,.06);
              p.mesh(roll,'round',ivory,0,0,0,.205,.74,.205).rotation.x=Math.PI/2;
              p.mesh(roll,'ring',oak,0,0,.376,.147,.147,.28);
            }
          }else{
            p.box(g,[copper,blue,oak,wood,'#667453'][(i+j*3)%5],x,y+.06+h/2,0,.185,h,.64);
            for(const t of [.11,h-.04])p.box(g,gold,x,y+t,.324,.178,.035,.01);
          }
        }
      }
      jug(g,1,3.1,0,blue);
      shelf.fold();
    }
    for(const [x,z] of [[5.9,7],[-6.3,-9],[6,-10]]){
      const {g,fold}=item(x,0,z,2.38,1.4);
      const table=group(g);table.rotation.y=Math.PI/2;
      trestle(table,2.38,1.36,1.02);
      book(g,-.22,1.28,0);
      p.mesh(g,'vase',blue,.79,1.15,.22,.29,.26,.29);
      p.mesh(g,'fold',ivory,.9,1.64,.22,.24,1.02,.1).rotation.z=-.42;
      p.beam(g,oak,[.76,1.2,.22],[1.04,2,.22],.018);
      fold();
    }
  }
  if(id===6){
    for(const z of [16,6,-9,-18]){
      const {g,fold}=item(7.7,0,z,3.41,1.76);
      for(const s of [-1,1]){
        p.box(g,birch,s*1.63,s>0?.51:.36,0,.12,s>0?1.02:.72,1.74);
        for(const t of [-1,1])p.mesh(g,'orb',oak,s*1.63,s>0?1.06:.76,t*.79,.19,.19,.19);
      }
      p.box(g,oak,0,.31,0,3.25,.25,1.63);
      p.box(g,ivory,0,.56,0,3.19,.29,1.68);
      p.mesh(g,'orb',ivory,1.06,.77,0,.93,.32,1.4);
      p.box(g,'#648999',-.45,.74,0,1.66,.08,1.75);
      for(const s of [-1,1]){
        p.box(g,blue,-.45,.54,s*.858,1.66,.44,.06);
        for(const x of [-1.12,.21])p.box(g,ivory,x,.786,s*.002,.033,.014,1.74);
      }
      fold();
      const chest=item(8.67,0,z-1.67,1.34,1.04);
      const n=chest.g;
      p.box(n,oak,0,.39,0,1.32,.78,1);
      p.box(n,birch,0,.81,0,1.39,.11,1.07);
      for(const s of [-1,1])p.box(n,wood,s*.49,.46,0,.078,.86,1.08);
      p.mesh(n,'round','!#ffca64',0,1.22,0,.36,.51,.36);
      for(const y of [.94,1.5])p.mesh(n,'round',ink,0,y,0,.47,.079,.47);
      for(let i=0;i<6;i++)p.mesh(n,'round',ink,.19*Math.sin(i*1.047),1.2,.19*Math.cos(i*1.047),.03,.54,.03);
      p.mesh(n,'cone',oak,0,1.64,0,.46,.24,.46);
      p.mesh(n,'ring',wood,0,1.81,0,.19,.22,.39);
      chest.fold();
    }
  }
  if(id===7){
    for(const [x,z] of [[6,6.1],[6,-9.6],[-6,8]]){
      const {g,fold}=item(x,0,z,3.27,6.92);
      trestle(g,6.9,1.49,.98);
      for(const s of [-1,1])trestle(group(g,s*1.36),6.63,.53,.52);
      for(let i=-2;i<=2;i++){
        const v=i*1.3;
        for(const s of [-1,1]){
          p.mesh(g,'vase',i%2?oak:copper,s*.42,1.08,v,.47,.21,.47);
          p.mesh(g,'round',wood,s*.42,1.18,v,.43,.018,.43);
        }
        if(i%2)jug(g,0,.99,v+.48,copper);
        else loaf(g,0,1,v+.37);
      }
      fold();
    }
    const ledge=item(-8.68,3.43,-.62);
    book(ledge.g,0,.19,0);ledge.fold();
  }
  if(id===8){
    for(const [x,z,y] of [[-1.07,5.55,1.66],[1.16,4.86,1.56],[-.81,.3,1.34]]){
      const {g,fold}=item(x,3.42,z);
      const color=x<0?'#423935':copper;
      const length=3.42-y;
      for(let j=0;j<(length-.46)/.13;j++)
        p.mesh(g,'ring',ink,0,-.13*j,0,.12,.19,.36).rotation.y=j%2?.88:0;
      p.mesh(g,'ring',ink,0,-length+.04,0,1.02,1.08,1.22);
      p.mesh(g,'orb',color,0,-length-.25,0,1.08,.94,1.08);
      p.mesh(g,'round',color,0,-length+.06,0,1.04,.11,1.04);
      p.mesh(g,'round',ink,0,-length+.124,0,.86,.04,.86);
      fold();
      const fire=item(x,.21,z,1.06,1.06);
      for(let j=0;j<7;j++){
        const angle=j*Math.PI*2/7;
        p.mesh(fire.g,'round',wood,.17*Math.sin(angle),.07,.17*Math.cos(angle),.11,.7,.11)
          .rotation.set(Math.PI/2,angle,0,'YXZ');
        p.mesh(fire.g,'fold',j%2?'!#ffac34':'!#e86924',.17*Math.sin(angle),.29,.17*Math.cos(angle),.24,.49+j*.025,.23)
          .rotation.set(-.37,angle,.32,'YXZ');
      }
      fire.fold();
    }
    const prep=item(0,1.35,-3.6);
    for(let i=0;i<4;i++)loaf(prep.g,-1.38+i*.29,0,Math.sin(i)*.56);
    jug(prep.g,1.4,0,-.57,copper);
    for(let i=0;i<14;i++){
      const a=i*2.4;
      p.mesh(prep.g,'fold',i%2?'#678642':'#93ad51',.36+.24*Math.cos(a),.28,.24*Math.sin(a),.55,.76,.53)
        .rotation.set(-.38,Math.PI/2-a,.15,'YXZ');
    }
    for(let j=0;j<4;j++)p.mesh(prep.g,'cone','#e78731',1.33,.12,j*.21+.11,.23,.74,.22).rotation.z=1.42+j*.12;
    prep.fold();
    for(const z of [-1,5]){
      const row=item(4.37,3.74,z);
      row.g.rotation.y=-Math.PI/2;
      for(let j=-2;j<=2;j++)jug(row.g,j*.74,0,0,j%2?copper:oak);
      row.fold();
    }
  }
}
