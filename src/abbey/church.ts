import type {Group} from 'three';
import {figure,group,Paper,ivory,stone,gold,blue,wood,umber} from './paper';
import {altarZ,bernard,type Obstacle} from './layout';
import type {RoomReveal} from './reveal';

// The eastern end starts at the crossing (z=0). An open inner arcade
// separates the sanctuary from the ambulatory and nine radial chapels.
export function chevet(p:Paper,shell:Group,blocks:Obstacle[],reveal:RoomReveal,
  lancet:(parent:Group,x:number,y:number,z:number,h:number,size:number)=>void){
  const block=(x:number,z:number,w:number,d:number)=>blocks.push({x,z,w,d});
  const step=Math.PI/9;
  // Close the spandrels above the lower ambulatory vaults. The parapet
  // follows the high choir, while the chapel roofs are much lower.
  p.box(shell,ivory,0,20.18,0,52.4,.36,28.4);
  p.box(shell,stone,0,9.98,-14.26,22.58,20.08,.42);
  p.box(shell,ivory,0,11.27,-10.9,22,.31,6.6);
  for(const s of [-1,1])p.box(shell,ivory,s*7.8,11.27,-3.85,6.4,.31,7.7);
  for(const s of [-1,1]){
    // Two pairs of side chapels, opening east off the arms.
    for(const x of [bernard.x,22.35]){
      const wall=group(shell,s*x);
      p.box(wall,ivory,0,10,-.23,7.99,20,.42);
      p.arch(wall,0,6,.12,3.32,5.08,.56);
      p.mesh(wall,'pane','#c6ab84',0,0,.03,6.42,10.48,.13);
      p.mesh(wall,'pane','#e4cda7',0,0,.12,6.02,9.96,.14);
      if(s<0||x!==bernard.x){
        lancet(wall,0,3.54,.22,4.27,1.14);
        p.box(wall,stone,0,.63,.74,3.18,1.26,1.07);
        p.box(wall,ivory,0,1.29,.74,3.43,.16,1.26);
        block(s*x,.74,3.43,1.26);
      }
    }
    p.box(shell,ivory,s*11.18,10,-7,.39,20,14.4);
    const gable=group(shell,s*7.76,0,-.24);
    p.box(gable,ivory,0,15.1,0,6.54,10.22,.44);
    p.box(gable,stone,0,10.05,.14,6.57,.29,.43);
    p.box(gable,ivory,0,10.36,.16,6.62,.21,.53);
    p.arch(gable,0,6.95,.19,3.23,3.11,.41);
    lancet(gable,0,11.1,.26,4.92,1.04);
    p.box(shell,ivory,s*4.55,14.05,-1.52,.46,10.14,3.12);
    p.arch(shell,s*4.54,6,-1.5,1.5,3.3,.36,Math.PI/2);
    p.mesh(shell,'vault',ivory,s*7.7,7,-1.5,6.55,4,3);
  }
  p.mesh(shell,'vault',ivory,0,12.4,-1.5,9,7.6,3);
  // A fan of trapezoidal spaces. Each local +Z points back to the apse.
  for(let i=0;i<9;i++){
    const a=(i-4)*step;
    const bay=group(shell,0,0,-3);bay.rotation.y=-a;
    const slab=(color:string,y:number,z:number,w:number,h:number,d:number)=>p.box(bay,color,0,y,z,w,h,d);
    slab(ivory,5.45,-10.97,4.03,11,.34);
    lancet(bay,0,2.14,-10.67,4.57,.96);
    slab(stone,.43,-10.21,2.32,.86,1.1);
    slab(ivory,.94,-10.21,2.54,.18,1.21);
    block(Math.sin(a)*10.15,-3-Math.cos(a)*10.15,1.75,1.64);
    p.arch(bay,0,5.3,-7.64,1.35,3.37,.28);
    p.mesh(bay,'vault',ivory,0,5.25,-9.25,4,4.31,3.48);
    slab(stone,9.87,-7.71,2.86,2.49,.34);
    slab(ivory,14.65,-4.51,1.72,10.8,.42);
    lancet(bay,0,10.12,-4.19,7.51,.73);
    p.arch(bay,0,6,-4.48,.79,3.43,.26);
    for(const r of [4.55,7.78]){
      const angle=a-step/2;
      const col=group(shell,r*Math.sin(angle),0,-3-r*Math.cos(angle));
      const height=r>5?5.3:6;
      p.mesh(col,'roll',ivory,0,height/2,0,.43,height,.43);
      p.mesh(col,'plinth','profile',0,.23,0,.63,.46,.63);
      p.mesh(col,'capital','profile',0,height-.32,0,.68,.64,.68);
      block(col.position.x,col.position.z,.72,.72);
    }
    const partition=group(bay);partition.rotation.y=step/2;
    p.box(partition,stone,0,4.66,-9.41,.23,9.32,3.53);
    for(let j=0;j<4;j++){
      const radius=7.95+j*.81;
      block(Math.sin(a-step/2)*radius,-3-Math.cos(a-step/2)*radius,.54,.54);
    }
    slab(ivory,10.8,-6.22,2.92,.38,3.73);
    p.beam(bay,stone,[0,18.75,-4.42],[0,20,0],.25);
  }
  p.box(shell,stone,9.41,4.7,-3,3.62,9.4,.23);
  for(const r of [4.55,7.78]){
    const h=r>5?5.3:6;
    p.mesh(shell,'roll',ivory,r,h/2,-3,.43,h,.43);
    p.mesh(shell,'capital','profile',r,h-.32,-3,.68,.64,.68);
    p.mesh(shell,'plinth','profile',r,.23,-3,.63,.46,.63);
    block(r,-3,.72,.72);
  }
  p.mesh(shell,'round',ivory,0,20,-3,9.48,.37,9.48);
  p.mesh(shell,'plinth','profile',0,19.61,-3,1.02,.52,1.02);
  p.mesh(shell,'round',stone,0,.07,-3,8.94,.14,8.94);
  block(0,-3.22,8.79,7.65);
  for(let i=0;i<3;i++){
    p.box(shell,i%2?stone:ivory,0,.07+i*.106,-1.51-i*.34,8.32-i*.34,.13,4.82);
    p.box(shell,umber,0,.065+i*.106,.91-i*.34,8.31-i*.34,.027,.035);
  }
  const first=shell.children.length;
  const altar=group(shell,0,0,altarZ);
  p.box(altar,ivory,0,.91,0,2.96,1.12,1.17);
  p.box(altar,stone,0,1.41,0,3.36,.1,1.46);
  p.box(altar,ivory,0,1.51,0,3.42,.09,1.51);
  p.box(altar,wood,0,3.29,-.48,.14,3.5,.14);
  p.box(altar,wood,0,4.19,-.48,1.81,.14,.14);
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=s*(2.15+i*.43),y=1.84+i*.21;
    p.mesh(altar,'round',umber,x,y/2,0,.072,y,.072);
    p.mesh(altar,'plinth','profile',x,.52,0,.34,.37,.34);
    p.mesh(altar,'round',ivory,x,y+.38,0,.145,.76,.145);
    p.mesh(altar,'fold','!#ffbb43',x,y+.87,0,.11,.21,.11);
  }
  reveal.mark(shell,first,0,.36,altarZ);
}

// Paper interpretation of the polychrome terracotta Transitus altarpiece.
export function saintBernard(p:Paper,node:Group){
  const clay='#a65631',ochre='#db9452';
  p.mesh(node,'pane',clay,0,.13,-.7,5.56,8.65,.23);
  p.mesh(node,'pane','#765143',0,.21,-.57,5.11,8.26,.19);
  p.arch(node,0,5.31,-.34,2.61,3.4,.31,0,true);
  for(const s of [-1,1]){
    p.mesh(node,'roll',ochre,2.62*s,2.7,-.36,.27,5.4,.27);
    p.mesh(node,'capital','profile',2.62*s,5.22,-.36,.49,.42,.49);
  }
  for(let j=0;j<17;j++){
    const a=j*Math.PI/16;
    p.mesh(node,'fold',j%2?gold:ochre,1.65*Math.cos(a),5.45+1.79*Math.sin(a),-.33,.41,1.44,.28).rotation.z=a-Math.PI/2;
  }
  for(let i=0;i<3;i++)p.box(node,i===1?ivory:stone,0,.31+i*.39,0,5.95-i*.18,.41,1.67-i*.14);
  p.box(node,clay,0,1.42,.29,3.26,.53,1.15);
  p.box(node,ivory,0,1.73,.29,3.38,.21,1.19);
  p.mesh(node,'orb',ivory,-.91,1.91,.42,1.2,.36,.91);
  const bern=figure(p,node,'monk').root;
  bern.position.set(1.37,2.25,.42);
  bern.rotation.set(-.65,0,Math.PI/2);
  bern.scale.setScalar(1.33);
  p.mesh(node,'ring',gold,-.81,2.27,.03,1.32,1.32,1.23);
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      const monk=figure(p,node,i?'reader':'monk');
      monk.root.position.set(s*(1.46+i*.72),1.2,i?.56:-.13);
      monk.root.rotation.y=-s*.69;
      monk.pose(0,false,s<0&&i===1);
    }
    for(let i=0;i<3;i++){
      const n=group(node,s*(1.94-.22*i*i),3.49+i*1.04,-.11);
      const angel=figure(p,n,'novice');
      angel.root.scale.setScalar(.51);
      angel.root.rotation.y=-s*.57;
      for(const wing of [-1,1])for(let j=0;j<3;j++)
        p.mesh(n,'fold',j?ivory:gold,wing*(.31+j*.09),.78-j*.14,-.12,.29,.88,.18).rotation.z=-wing*(.44+j*.29);
    }
  }
  const mary=group(node,0,3.04);
  p.mesh(mary,'ring',gold,0,2.43,-.14,1.44,1.44,1.4);
  p.mesh(mary,'flare',blue,0,1.02,0,1.67,2.24,.81);
  p.mesh(mary,'flare',ivory,0,1.03,.22,1,2.13,.66);
  p.mesh(mary,'orb',ivory,0,2.32,0,1.14,1.33,.79);
  p.mesh(mary,'orb','#efb988',0,2.35,.27,.76,.88,.63);
  for(const s of [-1,1]){
    p.mesh(mary,'orb',wood,s*.155,2.37,.562,.058,.081,.05);
    p.mesh(mary,'flare',blue,s*.72,1.74,0,.45,1.12,.47).rotation.z=s*1.28;
    p.mesh(mary,'orb','#efb988',s*1.27,1.58,0,.25,.23,.21);
  }
}
