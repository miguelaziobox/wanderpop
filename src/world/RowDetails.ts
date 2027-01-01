import type {Cards} from './CardModel';
import {streetWall,type Frontage} from './Frontage';
import {northRow,southRow,riverHall,terminal,bombarda} from './AlcobacaRows';

type Edge={m:Cards;w:number;h:number;ground:(x:number,y:number)=>number};
const stone='#e3cfad',ivory='#fff3d8',shadow='#815d45';

// Local coordinates along the street wall. Keep the arches on the same
// folding sheet as the gates, with a short return behind the raised crest.
function workshops({m,w,h,ground}:Edge,north:boolean,roof:string){
  const count=north?5:7,span=w/count;
  const panel=(x:number,d:number,z:number,width:number,height:number,color:string)=>
    m.face([[x-width/2,-d,z],[x+width/2,-d,z],[x+width/2,-d,z+height],[x-width/2,-d,z+height]],color);
  for(let i=0;i<count;i++){
    const x=(i+.5)*span-w/2;
    const paint=(north?['#f5d399','#f5cd7c','#edd297']:['#e6aa49','#f1bc60','#f5d495'])[i%3];
    const door=(north?['#295477','#ddd1b8','#716b61']:['#34483d','#724834','#918876'])[i%3];
    const bottom=ground(x,0)-.16;
    panel(x,.033,bottom,span,h-bottom,paint);
    panel(x,.05,bottom,span,1.38,'#af9f89');
    panel(x,.07,bottom+1.32,span,.14,stone);
    panel(x,.075,bottom+1.26,span,.06,shadow);
    const crest=(t:number)=>h+.88*Math.cos(Math.PI*t/2)**2;
    const half=span*.296;
    for(const s of [-1,1]){
      const mid=x+s*(span*.5+half)/2;
      panel(mid,.085,h-.34,span*.5-half,.26,stone);
      panel(mid,.096,h-.08,span*.5-half,.12,roof);
      panel(x+s*(half-.13),.082,bottom,.25,h-bottom-.28,stone);
    }
    for(let k=0;k<10;k++){
      const a=k/5-1,b=(k+1)/5-1,l=x+half*a,r=x+half*b,u=crest(a),v=crest(b);
      const course=(d:number,lo:number,hi:number,c:string)=>
        m.face([[l,-d,u+lo],[r,-d,v+lo],[r,-d,v+hi],[l,-d,u+hi]],c);
      m.face([[l,-.06,h-.36],[r,-.06,h-.36],[r,-.06,v],[l,-.06,u]],paint);
      course(.09,-.36,-.28,shadow);
      course(.12,-.28,-.08,ivory);
      course(.15,-.08,.04,roof);
      m.face([[l,-.15,u+.04],[r,-.15,v+.04],[r,.24,v+.04],[l,.24,u+.04]],roof);
      m.face([[r,.24,h-.15],[l,.24,h-.15],[l,.24,u+.04],[r,.24,v+.04]],paint);
    }
    const width=span*(i%3===0?.34:.39);
    const lintel=h-.65;
    panel(x,.10,bottom,width+.38,lintel-bottom+.18,stone);
    panel(x,.12,bottom,width,lintel-bottom,door);
    panel(x,.14,lintel-.48,width,.44,'#423c34');
    for(let j=0;j<4;j++){
      const mid=x+width*((j+.5)/4-.5);
      const step=(lintel-.5-bottom)/3;
      for(let k=0;k<3;k++){
        const z=bottom+k*step;
        panel(mid,.15,z,width/4-.06,step-.04,'#504438');
        panel(mid,.16,z+.064,width/4-.18,step-.16,door);
      }
      panel(mid,.16,lintel-.49,.057,.48,stone);
    }
    for(const s of [-1,1]){
      const u=x+s*span*.39,base=ground(u,0)+(i%2?1.18:-.14);
      panel(u,.081,base,1.42,lintel-base+.12,stone);
      panel(u,.098,base,1.16,lintel-base,i%2?'#576868':door);
      panel(u,.112,base,.058,lintel-base,stone);
      panel(u,.112,lintel-.52,1.16,.075,stone);
    }
  }
}

function chapel({m,w,h,ground}:Edge){
  const g=ground(0,0),base=g+3.45;
  m.box(0,-.09,g-.15,w*.46,.2,3.18,'#553e37');
  for(let k=-2;k<=2;k++)m.box(k*w*.084,-.23,g+.15,w*.079,.11,2.52,'#674e39');
  m.box(0,-.1,base,w*.94,.22,h-base-.3,'#bf674e');
  m.box(0,-.23,base,w*.9,.09,.91,'#594643');
  for(const s of [-1,1]){
    const x=s*w*.47;
    m.face([[x,-.32,g],[x-s*.5,-.32,g],[0,-.32,h-.36],[0,-.32,h+.82]],ivory);
    m.face([[x,-.42,base-.5],[0,-.42,base+.25],[0,-.42,base+.56],[x,-.42,base-.18]],ivory);
  }
  m.box(0,-.4,base+1.25,.18,.13,1.46,ivory);
  m.box(0,-.4,base+2.13,.91,.14,.15,ivory);
}

// The continuous LiDAR outline cuts across several neighbouring houses.
// Dress each visible segment independently without inventing back lots.
function terrace({m,w,h,ground}:Edge,index:number){
  const houses:[string,string,number,number[],Frontage['sash']][][]=[
    [['#fff1d2','#355346',3,[1],'french'],['#e6d4ad','#244639',4,[2,3],'arched']],
    [['#928e77','#773c32',3,[],'arched'],['#fff4db','#295677',2,[0,1],'french'],['#e0caad','#604d41',3,[0,1],'paired']],
    [['#f5e7cc','#415543',4,[0,1,2,3],'paired'],['#e2a698','#315547',2,[0,1],'paired'],
      ['#fff6df','#214d3d',3,[],'french'],['#f7ddbc','#625043',2,[0],'hung'],['#f4eed1','#2c5748',3,[1],'paired']]
  ];
  const row=houses[index],span=w/row.length;
  row.forEach(([paint,trim,n,balconies,sash],i)=>{
    const l=span*i-w/2,r=l+span;
    m.face([[l,-.03,ground(l,0)-.2],[r,-.03,ground(r,0)-.2],[r,-.03,h-.3],[l,-.03,h-.3]],paint);
    streetWall('castelo-'+index+'-'+i,{front:0,floors:2,bays:[n,n],door:i%2?0:1,shutters:index===2&&i===2,
      rail:balconies.length>1?'gallery':'iron',balconies,sash,trim},0,span,h,x=>ground(l+x,0)-.12,
      (x,y,z)=>[x+l,Math.max(y,-.44)-.03,z],m.face,trim,1);
  });
}

// Looking from the cinema. The long vent stops before the covered bus entry.
function busStation({m,w,h,ground}:Edge){
  const left=-w/2,right=w/2,door=right-9.6;
  const face=(a:number,b:number,z:number,top:number,d:number,paint:string)=>
    m.face([[a,-d,z],[b,-d,z],[b,-d,top],[a,-d,top]],paint);
  const start=left+5.4,end=door-2.2;
  face(start,end,h-5.7,h-3.1,.07,'#3f4341');
  for(let i=0;i<4;i++)face(start,end,h-5.7+i*.82,h-5.55+i*.82,.17,'#d7c6ae');
  for(let i=0;i<12;i++){
    const a=start+i*(end-start)/12,b=start+(i+1)*(end-start)/12;
    face(a,b,h-3.1,h-.27,.07,i%3?'#ae5344':'#c26951');
    face(a-.07,a+.07,ground(a,0),h-.22,.19,stone);
  }
  face(end-.07,end+.07,ground(end,0),h-.22,.19,stone);
  m.box((start+end)/2,-.12,h-.26,end-start+.5,.43,.28,'#b69772');
  const floor=ground(door,0);
  face(door,right,floor-.5,h-2.2,.09,'#443933');
  face(door+.57,right-.57,floor-.5,h-2.75,.11,'#302d2b');
  for(const x of [door+.23,right-.23])m.box(x,-.19,floor-.35,.46,.48,h-1.85-floor,stone);
  m.box(door+4.8,-.52,h-2.35,9.85,1.14,.49,stone);
  const tower=m.at(left+1.85,0,ground(left,0));
  tower.box(0,0,-.4,2.4,2.6,h+5.6,'#ba5342');
  tower.box(0,-1.34,.3,1.36,.16,h+4.45,'#e1ba86');
  tower.box(0,-1.46,h+3.65,.45,.12,.45,'#55473c');
}

export function rowDetails(id:string,edge:(i:number)=>Edge,roof:string){
  if(id===bombarda){
    const fronts:[number,string,number,number[],boolean][]=[
      [2,'#dfb1a2',6,[1,2,4],false],[3,'#9b9185',3,[0,1,2],true],
      [4,'#e5a89b',4,[1],false],[5,'#fff0d9',2,[0,1],false],[6,'#f9e4cd',2,[1],true]
    ];
    for(const [side,paint,n,balconies,shop] of fronts){
      const {m,w,h,ground}=edge(side);
      m.face([[-w/2,-.028,ground(-w/2,0)-.16],[w/2,-.028,ground(w/2,0)-.16],
        [w/2,-.028,h-.3],[-w/2,-.028,h-.3]],paint);
      streetWall(id+'-'+side,{front:0,floors:side>=4?3:2,shop,bays:[n,n],door:0,
        sash:side===2?'arched':'paired',rail:'gallery',balconies},0,w,h,
        x=>ground(x-w/2,0)-.12,(x,y,z)=>[x-w/2,Math.max(-.42,y)-.028,z],m.face,'#554637',1);
    }
  }
  if(id==='osm_way_1120311669'){
    const {m,w,h,ground}=edge(6);
    for(let i=0;i<16;i++){
      const l=w*(i/16-.5),r=l+w/16;
      m.face([[l,-.022,ground(l,0)],[r,-.022,ground(r,0)],[r,-.022,h/2],[l,-.022,h/2]],
        ['#b49a7c','#cdb598','#c5a984'][i%3]);
    }
  }
  if(id==='osm_way_1120313953'){
    const {m,w,h,ground}=edge(6);
    for(let i=0;i<10;i++){
      const x=w*(.4-i*.04),z=ground(x,0);
      m.box(x,-.51,z-.15,w*.04,.82,.16+(h*.5-z)*(i+1)/10,'#d7c6ad');
    }
  }
  if(id===terminal)busStation(edge(2));
  if(id==='osm_way_1120555576'){
    const {m,w,h}=edge(1);
    for(const side of [-1,1])m.box(side*(w/2-.23),-.09,-.34,.42,.25,h+.34,stone);
    m.box(0,-.08,-.28,2.52,.23,3.8,stone);
    m.box(0,-.21,-.18,2.01,.12,3.33,'#49362d');
    m.box(0,-.28,.04,.06,.04,3.1,shadow);
    m.box(0,-.19,3.46,2.89,.52,.21,ivory);
    m.box(0,-.08,h-.23,w+.22,.39,.24,stone);
    m.box(0,-.15,h+1.12,.16,.17,1.4,stone);
    m.box(0,-.15,h+2.03,.96,.17,.16,stone);
  }
  if(id==='combatentes_blue'){
    const {w,h,ground,m}=edge(0);
    for(let i=0;i<=3;i++){
      const x=(w-.4)*(i/3-.5),base=ground(x,0)-.12;
      m.box(x,-.38,base,.4,.72,h/5-base,ivory);
    }
    m.box(0,-.4,h/5-.28,w,.8,.32,ivory);
  }
  if(id==='combatentes_cream'||id==='combatentes_coral'){
    const {w,h,m}=edge(0);
    for(const x of [-w/6,0,w/6])m.box(x,-.32,h/4,.24,.64,h*.75,ivory);
    m.box(0,-.34,h-.26,w/3+.3,.7,.26,ivory);
  }
  if(id==='combatentes_corner'){
    const {w,h,ground,m}=edge(2);
    streetWall(id,{front:0,floors:5,bays:[5,6],shop:true,door:1,sash:'paired',rail:'slab',
      band:'a04b42',balconies:[0,1,2,3,4,5]},0,w,h,x=>ground(x-w/2,0),(x,y,z)=>[x-w/2,y,z],m.face,'#695044',1);
    for(let i=0;i<=3;i++)m.box((w-.3)*(i/3-.5),-.54,h/5,.3,1.1,h*.8,ivory);
    m.box(0,-.25,h/5-.51,w,.53,.48,'#a22f52');
  }
  if(id==='lid_101'){
    const {w,h,ground,m}=edge(16);
    streetWall(id,{front:0,floors:4,bays:[4,4],door:0,sash:'screen',rail:'slab',band:'91a09c',
      balconies:[1,2]},0,w,h,x=>ground(x-w/2,0),(x,y,z)=>[x-w/2,y,z],m.face,'#5c625b',1);
  }
  if(id===northRow||id===southRow)workshops(edge(id===northRow?2:9),id===northRow,roof);
  if(id===riverHall)chapel(edge(8));
  if(id==='lid_78')[3,4,6].forEach((side,i)=>terrace(edge(side),i));
}
