import {Cards,wood,dark,cream} from './CardModel';
import type {Ground} from './PublicRealm';
import type {StreetClearance} from './StreetClearance';
import type {WalkSpace} from './WalkSpace';
import layout from './alcobacaParks.json';

export function parkDetails(root:Cards,g:Ground,clear:StreetClearance,space?:WalkSpace){
  const free=(x:number,y:number,r:number)=>clear.clear(x,y,r)&&(!space||space.clear(x,y,r));
  // Praça João de Deus Ramos. An interpretive reflecting pool set in
  // the south garden between the two diagonal walks, facing the court.
  const x=303,y=385,z=g(x,y);
  const pool=root.at(x,y,z,.32);
  pool.round(0,0,-1.2,4.86,4.86,1.58,wood,32);
  pool.round(0,0,.38,4.96,4.96,.21,cream,32);
  pool.round(0,0,.59,4.46,4.46,.025,'#529397',32);
  pool.round(0,0,.615,3.98,3.98,.02,'#68bbc0',32);
  pool.round(0,0,.64,.78,.61,.48,cream,12);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const jet=pool.at(0,0,1.12,a);
    for(let j=0;j<7;j++){
      const u=j/7;
      jet.box(.36+2.35*u,0,3.5*u*(1-u)-.52*u,.13,.14,.24,'#c7f1e7');
    }
    jet.box(2.8,0,-.465,.63,.1,.036,'#e4f6ed');
    for(let k=0;k<3;k++)pool.box(3.2*Math.cos(a+k*.08),3.2*Math.sin(a+k*.08),.648,.12,.19,.02,'#a4d5cf');
  }
  space?.add(x,y,x,y,4.95);
  // Terraces around the mapped open-air theatre, with gaps for walks.
  for(let row=0;row<3;row++)for(let i=0;i<17;i++){
    const a=.1+i*.188,r=8.5+row*1.6,u=280+r*Math.cos(a),v=435+r*Math.sin(a);
    if(!clear.clear(u,v,1.3))continue;
    const tier=root.at(u,v,g(u,v),a+Math.PI/2);
    tier.box(0,0,-.43,1.64,.96,.8+.22*row,wood);
    tier.box(0,0,.37+.22*row,1.68,1,.13,cream);
  }
  // Mature shade trees in the clusters visible on the DGT aerial.
  // Keep the crossing axes open. Use low planters along the two paths.
  for(const [u,v] of [[253,441],[263,450],[270,462],[287,459],[296,456],[308,452],
    [302,434],[313,431],[312,417],[277,414],[275,402],[267,411],[262,397],
    [277,380],[288,374],[314,399],[321,398],[326,385],[323,368],[343,373],
    [360,381],[363,396],[371,403],[377,418],[353,467],[306,472],[330,470]]){
    if(!free(u,v,1.34))continue;
    const tree=root.at(u,v,g(u,v),u*.71);
    tree.round(0,0,-.32,.42,.21,5.25,dark,7);
    for(let i=0;i<3;i++){
      const branch=tree.at(0,0,0,i*2.08);
      const h=3.6+((u+i)%3)*.65,r=2.3+(v+i)%3*.48;
      const col=['#506d40','#7a964a','#658348'][(u+i)%3];
      branch.round(1.48,0,h,.52,r,1.62,col,7);
      branch.round(1.48,0,h+1.62,r,1.31,2.7,col,7);
    }
  }
  for(const [u,v,a,n] of [[299,394,.32,6],[297,375,.32,6],[309,419,.32,5],[272,395,.32,6],[303,445,.32,6],[313,380,1.89,6]]){
    for(let i=0;i<n;i++){
      const X=u+i*1.49*Math.cos(a),Y=v+i*1.49*Math.sin(a);
      if(!free(X,Y,.84)||Math.hypot(X-x,Y-y)<5.4)continue;
      const hedge=root.at(X,Y,g(X,Y),a);
      hedge.box(0,0,-.27,1.53,.92,.62,wood);
      hedge.round(0,0,.35,.84,.64,.65,'#628047',7);
      for(const s of [-1,1])hedge.round(.31*s,.11,1,.17,.13,.16,s<0?cream:'#e8884a',6);
    }
  }
  const counts=[0,0,0,0];
  for(const [i,[kind,u,v,a]] of layout.sites.entries()){
    if(Math.hypot(u-x,v-y)<7||Math.hypot(u-280,v-435)<14)continue;
    const r=[2.6,1.66,2.85,1.32][kind];
    if(!free(u,v,r))continue;
    const height=g(u,v);
    if(Math.abs(g(u+r,v)-g(u-r,v))+Math.abs(g(u,v+r)-g(u,v-r))>.79)continue;
    const m=root.at(u,v,height,a);
    counts[kind]++;
    if(kind===0){
      const h=3+i%5*.45;
      m.round(0,0,-.33,1.18,1.13,.53,wood);
      m.round(0,0,.2,1.04,1.04,.08,'#7f9647');
      m.round(0,0,.24,.21,.115,h,dark,6);
      // Three folded sheets with a crease along each crown.
      for(let j=0;j<3;j++){
        const leaf=m.at(0,0,h-.95,j*Math.PI/3);
        const w=1.72+i%4*.41;
        for(const s of [-1,1]){
          const c=['#516f46','#87a651','#668549','#9ca749'][(i+j+(s>0?1:0))%4];
          leaf.face([[0,0,0],[s*w,.43,1.4],[s*w*.86,.45,3.22],[0,0,4.8+i%3*.55]],c);
        }
      }
    }else if(kind===1){
      for(const s of [-1,1]){
        m.box(s*.86,0,-.31,.16,.68,.86,dark);
        m.box(s*.86,.27,.54,.11,.14,.73,dark);
      }
      for(let j=0;j<3;j++)m.box(0,.22*j-.23,.55,2.34,.19,.09,wood);
      for(let j=0;j<2;j++)m.box(0,.31,.8+j*.25,2.34,.1,.2,'#ac6542');
    }else if(kind===2){
      m.box(0,0,-.55,5,.44,1.17,'#d7ad79');
      m.box(0,0,.62,5.08,.56,.14,cream);
      for(const s of [-1,1])m.box(s*2.35,0,-.5,.51,.61,1.36,'#b88355');
    }else{
      m.round(0,0,-.32,.93,1,.78,wood);
      m.round(0,0,.46,.91,.72,.44,'#678355');
      for(let j=0;j<8;j++)m.round(.63*Math.cos(j*2.4),.63*Math.sin(j*2.4),.9,.18,.11,.19,['#f9ce61','#e47850',cream][j%3],5);
    }
  }
  return counts;
}
