import {Cards,cream} from './CardModel';
import {paperFootprint,type Face,type Rings} from './PaperFootprint';
import {capTravel} from './Plywood';

type Shop={name:string;edge:number;band:string;wall?:string;height?:number;roof?:string};
export const retail:Record<string,Shop>={
  osm_way_278657694:{name:'INTERMARCHE',edge:7,wall:'#575553',band:'#ba3630',height:7.5},
  osm_way_281953888:{name:'LIDL',edge:2,wall:'#f1e3cc',band:'#244f86',roof:'#c87c59',height:6.3},
  osm_way_495712625:{name:'PINGO DOCE',edge:6,wall:'#decfbb',band:'#216454',height:7},
  osm_way_980225944:{name:'CONTINENTE',edge:6,wall:'#fff4db',band:'#b73333',height:8.6},
  osm_way_1096667576:{name:'ALDI',edge:3,wall:'#918d83',band:'#28528a',height:6.8},
  osm_way_863755859:{name:'SPAR',edge:3,band:'#982f32'},
  osm_way_278570748:{name:'CENTRO COMERCIAL GAFA',edge:7,band:'#34363d'},
  osm_way_1120540617:{name:'DESPENSA',edge:-1,band:'#557956'}
};
// Five rows of three-bit strokes. Cut lettering shares the chunk draw call.
const letters:Record<string,number[]>={B:[6,5,6,5,6],A:[2,5,7,5,5],C:[7,4,4,4,7],D:[6,5,5,5,6],E:[7,4,6,4,7],G:[7,4,5,5,7],
  H:[5,5,7,5,5],I:[7,2,2,2,7],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[5,7,7,7,5],O:[7,5,5,5,7],
  P:[7,5,7,4,4],R:[6,5,6,5,5],S:[7,4,7,1,7],T:[7,2,2,2,2],U:[5,5,5,5,7],V:[5,5,5,5,2],Z:[7,1,2,4,7]};
letters.F=[7,4,6,4,4];
export function sign(m:Cards,shop:Pick<Shop,'name'|'wall'|'band'>,z:number,width:number,scale=shop.wall?.28:.15){
  const u=Math.min(scale,width/(shop.name.length*4+3)),w=(4*shop.name.length+2)*u;
  m.box(0,-.32,z,w,.16,7*u,shop.band);
  m.box(0,-.34,z-.09,w+.14,.19,.09,shop.name==='LIDL'?'#ffcd42':shop.name==='ALDI'?'#f68d39':cream);
  [...shop.name].forEach((ch,i)=>letters[ch]?.forEach((bits,j)=>{
    for(let k=0;k<3;k++)if(bits&(4>>k)){
      const a=(i*4+k+1.5)*u-w/2,b=z+(5-j)*u;
      m.face([[a,-.41,b],[a+u,-.41,b],[a+u,-.41,b+u],[a,-.41,b+u]],cream);
    }
  }));
}

export function store(shop:Shop,rings:Rings,base:number,top:number,ground:(x:number,y:number)=>number,emit:Face,front=-1){
  const ring=rings[0],big=!!shop.wall;
  if(shop.wall)paperFootprint(rings,base,top,shop.wall,shop.roof??'#b9afa1',emit);
  // Pingo's street setback splits two edges. Keep the entrance on the same wall.
  const entrance=shop.name==='PINGO DOCE'?ring.length-1:shop.edge<0?front:shop.edge;
  ring.forEach(([x,y],i)=>{
    const [a,b]=ring[(i+1)%ring.length],w=Math.hypot(a-x,b-y);
    if(w<.5||(!big&&i!==entrance))return;
    const floor=ground((x+a)/2,(y+b)/2);
    const m=new Cards(emit).at((x+a)/2,(y+b)/2,floor,Math.atan2(b-y,a-x));
    const h=top-floor,dark='#343d3a',glass='#496271',blue=shop.name==='CONTINENTE';
    if(big){
      const roof=m.part(capTravel);
      roof.box(0,.1,h-.07,w,.25,.24,cream);
      m.box(0,-.055,h-.52,w,.15,.4,blue?'#426890':dark);
      m.box(0,-.04,base-floor,w,.09,Math.max(.5,floor-base+.6)+(blue?2.45:0),blue?'#47799c':dark);
      if(w>23){
        for(let j=1;j<w-1;j+=3)m.box(j-w/2,-.06,.55,.09,.13,h-.95,shop.name==='INTERMARCHE'?'#77706a':cream);
        if(i!==entrance){
          for(const j of [-2,2]){
            m.box(j,-.1,-.28,3.55,.14,3.84,dark);
            for(let k=0;k<6;k++)m.box(j,-.18,.52*k,3.1,.08,.49,'#9b9991');
          }
        }
      }
    }
    if(i!==entrance||w<3)return;
    const size=Math.min(w-.6,big?(shop.name==='ALDI'?w*.83:24):17);
    const sill=big?3.9:2.33;
    m.box(0,-.14,-.25,size,.13,sill+.25,glass);
    // Sliding doors with a central joint and two horizontal safety strips.
    const door=Math.min(size*.34,3.6);
    m.box(0,-.255,-.12,door,.05,sill*.77, '#718a8d');
    for(const side of [-1,0,1])m.box(side*door/2,-.29,-.13,.065,.05,sill*.77,cream);
    for(const z of [.94,1.12])m.box(0,-.29,z,door,.04,.055,shop.band);
    const count=Math.max(2,2*Math.round(size/3.2));
    for(let k=0;k<=count;k++)m.box(size*(k/count-.5),-.23,-.25,.09,.1,sill+.25,cream);
    m.box(0,-.23,sill*.77,size,.1,.095,cream);
    m.box(0,-.2,sill,size+.45,.2,big?1.18:.82,shop.name==='SPAR'?'#387465':shop.band);
    const awning=big&&shop.name!=='PINGO DOCE'&&shop.name!=='INTERMARCHE'?1.85:.45;
    m.box(0,-awning/2,sill-.17,size+.36,awning,.17,cream);
    if(awning>1)for(const side of [-1,1]){
      const u=side*(size/2-.4),v=-awning+.22;
      const bottom=ground((a+x)/2+(u*(a-x)-v*(b-y))/w,(b+y)/2+(u*(b-y)+v*(a-x))/w)-floor-.12;
      m.box(u,v,bottom,.22,.22,sill-bottom,dark);
    }
    const plaque=shop.name==='SPAR'?m.at(-size*.13,0,0):m;
    sign(plaque,shop,sill+.05,size,shop.name==='CENTRO COMERCIAL GAFA'?.19:undefined);
    if(shop.name==='LIDL'||shop.name==='ALDI'){
      const lidl=shop.name==='LIDL',u=-size*.36;
      m.box(u,-.28,sill-.04,2.4,.15,2.4,lidl?'#285291':'#e16433');
      if(lidl){
        for(let j=0;j<20;j++){
          const rim=(k:number):[number,number,number]=>[u+Math.cos(k*Math.PI/10),-.39,sill+1.16+Math.sin(k*Math.PI/10)];
          m.face([[u,-.39,sill+1.16],rim(j),rim(j+1)],'#fdcb32');
        }
        m.box(u,-.43,sill+1,.98,.08,.23,'#b73128');
      }else{
        m.box(u,-.39,sill+.13,2.05,.08,2.05,shop.band);
        for(let j=0;j<3;j++){
          const x=u-.84+j*.29;
          m.face([[x,-.44,sill+.56],[x+.17,-.44,sill+.56],[x+.8,-.44,sill+1.9],[x+.63,-.44,sill+1.9]],'#88dbed');
        }
      }
    }
    if(blue)sign(m.at(8,0,0),{name:'MODELO',band:'#305588'},sill+.06,5,.15);
    if(big){
      const roof=m.part(capTravel);
      const rows=blue?4:shop.name==='INTERMARCHE'?3:1;
      const span=blue?56:shop.name==='ALDI'?41:18;
      for(let row=0;row<rows;row++){
        const depth=7+row*10;
        for(const side of [-1,1]){
          const x=side*span*.29;
          roof.box(x,depth,h,span*.2,2.4,.36,dark);
          roof.box(x,depth,h+.36,span*.2-.2,2.2,.12,'#718a8d');
          roof.box(x,depth,h+.48,.12,2.2,.045,cream);
        }
      }
      for(let j=-span/2;j<=span/2;j+=1.8)roof.box(j,6+rows*5,h,.05,10+rows*10,.06,cream);
      if(shop.name==='INTERMARCHE')m.box(-size/2+.96,-.24,-.2,2.2,.32,h+.97,shop.band);
    }
  });
}
