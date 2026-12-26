import {Cards} from './CardModel';
import type {TerrainGrid} from '@/schemas/citySchema';
import {piece,ply,baseTravel,capTravel} from './Plywood';
import type {Face,Point} from './PaperFootprint';
import {hash01} from './houseFit';

export interface Frontage {
  front:number; floors:number; pitch?:number; blind?:number[]; paint?:string; shop?:boolean;
  rows?:Record<number,Record<number,[number,number][]>>;
  kind?:'canopy'|'utility'|'glasshouse'|'hangar'|'engineHouse'|'kiosk';
  roof?:'flat'|'hip'|'gable'|'cross'; tile?:string; trim?:string;
  band?:string; door?:number; shutters?:boolean;
  sash?:'paired'|'french'|'arched'|'ribbon'|'screen'|'hung';
  rail?:'gallery'|'iron'|'stone'|'slab';
  garage?:boolean; dormers?:number;
  units?:number; panels?:boolean; lights?:number;
  bays?:[number,number]; balconies?:number[]; awning?:boolean;
}
type WallPoint=(x:number,y:number,z:number)=>Point;
const glass=['#496271','#48606a','#54717a','#718a8d','#6b828e'];
const ashlar='#ead2ad';
const bone='#fff0cc', maple='#d5ab7c',ink='#674e39';
export function streetWall(id:string,plan:Frontage,edge:number,len:number,top:number,
  floorAt:(x:number)=>number,point:WallPoint,draw:Face,trim:string,style:number){
  const front=plan.front===edge;
  if(plan.blind?.includes(edge)||len<2.1)return;
  const [a,b]=point(0,0,0),[u,v]=point(0,-1,0),nx=u-a,ny=v-b;
  let face=draw;
  trim=plan.trim??trim;
  const seed=(key:string)=>hash01(id+'-'+key);
  const local=(key:string)=>seed(edge+'/'+key);
  const observed=plan.rows?.[edge];
  const works=style===5&&!plan.sash&&!plan.garage&&!plan.shop;
  const band=plan.band?'#'+plan.band:undefined;
  const store=front&&(plan.shop??style===3)&&!works;
  const modern=plan.panels||(!plan.bays&&style===4)||plan.floors>=5||!!(band&&plan.balconies?.length);
  const units=plan.units&&len>34?plan.units:0;
  const levels=works?1:plan.floors;
  const pitch=works?6.4:front&&plan.pitch?plan.pitch*(.92+.16*seed('spacing')):modern?3.15+1.4*seed('spacing'):2.48+1.65*seed('spacing');
  const simple=!units&&!plan.panels&&!front&&!observed&&local('secondary')<.6;
  const width=modern?1.57+seed('opening')*.8:.82+seed('opening')*.61;
  const size=modern?1.14+.57*seed('sash'):1.49+.54*seed('sash');
  const townhouse=id==='osm_way_603306252';
  const pink=id==='osm_way_603306251';
  const bank=id==='osm_way_603306250';
  if(townhouse)trim='#235b4d';
  const shutters=townhouse||(plan.shutters??(!modern&&!plan.bays&&seed('screen')<.29));
  const sash=plan.sash??(modern?(seed('modern')<.55?'screen':'paired'):
    (['hung','paired','french','arched','french','hung'] as const)[Math.floor(seed('lights')*6)]);
  const rail=plan.rail??(modern?'slab':seed('wrought')<.22?'stone':'iron');
  const iron='#343d3a';
  const frame=plan.bays?bone:seed('stone')<.33?maple:bone;
  const panel=(x:number,y:number,z:number,w:number,h:number,color:string)=>{
    const rect=[point(x-w/2,-y,z-h/2),point(x+w/2,-y,z-h/2),point(x+w/2,-y,z+h/2),point(x-w/2,-y,z+h/2)];
    if((y===.055||y===.064)&&h>.6)ply(face,rect,color,[-(y+.01)*nx,-(y+.01)*ny,0]);
    else face(rect,color);
  };
  const ledge=(l:number,r:number,d:number,z:number,color:string)=>{
    ply(face,[point(l,-d,z),point(r,-d,z),point(r,0,z),point(l,0,z)],color,[0,0,-.132]);
  };
  if(plan.kind){
    const base=floorAt(len/2),height=top-base;
    if(plan.kind==='kiosk'){
      panel(len/2,.12,top-.58,len,1.04,'#55473c');
      panel(len/2,.14,top-1.11,len,.16,'#c46244');
      if(len<10){
        const n=Math.max(1,Math.floor(len/1.94));
        for(let i=0;i<n;i++){
          const x=(i+.5)*len/n;
          panel(x,.081,base+1.93,len/n-.18,3.16,glass[2]);
          panel(x,.11,base+2.88,len/n-.18,.09,bone);
        }
      }else if(front)panel(len*.51,.1,base+1.37,1.91,2.78,ink);
      return;
    }
    if(plan.kind==='utility'){
      const w=Math.min(len-.4,1.58),h=Math.min(2.4,height*.79);
      if(front||plan.front<0){
        panel(len/2,.095,base+h/2,w,h,'#674e39');
        for(let i=0;i<5;i++)panel(len/2,.13,base+h*(.6+i*.07),w*.74,.054,maple);
      }
      if(height>3.7)panel(len/2,.075,top-.86,len*.62,.31,'#496271');
      return;
    }
    if(plan.kind==='glasshouse'){
      const n=Math.max(1,Math.round(len/2.3));
      for(let j=0;j<n;j++){
        const x=len*(j+.5)/n,g=floorAt(x);
        panel(x,.064,(top+g)/2,len/n-.12,Math.max(.15,top-g-.42),'#718a8d');
      }
      panel(len/2,.095,top-.75,len,.1,bone);
      return;
    }
    if(plan.kind==='hangar'){
      const n=Math.ceil(len/2.6);
      for(let j=0;j<n;j++)panel(len*(j+.5)/n,.067,top-1.62,len/n-.19,.76,'#496271');
      if(front){
        const width=len/(plan.bays?.[0]??1);
        for(let bay=0;bay<(plan.bays?.[0]??1);bay++){
          const x=width*(bay+(id.endsWith('9')?.36:id.endsWith('7')?.59:.46)),w=width*.46,h=height*.69;
          if(!bay&&!plan.trim)for(const [z,color] of [[.93,'#c46244'],[.64,'#ebc57e']] as const)panel(len/2,.052,base+z,len,.28,color);
          panel(x,.1,base+h/2,w,h,plan.trim??'#235b4d');
          for(let j=1;j<12;j++)panel(x+w*(j/12-.5),.136,base+h/2,.07,h,'#547268');
          panel(x,.16,base+h+.14,w+.44,.23,bone);
        }
      }
      return;
    }
    if(plan.kind==='engineHouse'){
      const n=front?7:Math.max(1,Math.round(len/4));
      for(let j=0;j<n;j++){
        const x=(j+.5)*len/n,w=len/n;
        panel(x,.068,top-1.44,w*.89,1.46,glass[1]);
        panel(x,.09,top-1.44,.076,1.46,maple);
        panel(x-w/2+.11,.14,base+height/2,.21,height,ink);
        if(front||len>20){
          const h=height*.61;
          panel(x,.086,base+h/2,w-.39,h,'#9b4036');
          panel(x,.116,base+h*.64,w-.43,h*.21,glass[0]);
          panel(x,.151,base+h/2,.09,h,ink);
        }
      }
      return;
    }
  }
  // Three concentric cuts form the stone arch, its recessed fanlight and key.
  function arch(x:number,z:number,w:number,r:number){
    const base=point(x,-.139,z);
    for(let i=0;i<8;i++){
      const cut=(j:number,d:number,extra:number)=>point(x+(w/2+extra)*Math.cos(j*Math.PI/8),-d,z+(r+extra)*Math.sin(j*Math.PI/8));
      face([base,cut(i,.139,0),cut(i+1,.139,0)],glass[0]);
      face([cut(i,.153,0),cut(i,.153,.127),cut(i+1,.153,.127),cut(i+1,.153,0)],frame);
      if(i===2||i===4||i===6)face([point(x-.025,-.155,z),point(x+.025,-.155,z),cut(i,.155,0)],bone);
    }
    panel(x,.16,z,w+.25,.075,frame);
    panel(x,.162,z+r+.05,.135,.205,maple);
  }
  if(front){
    const base=floorAt(len/2);
    panel(len/2,.037,base+.46,len,.61,rail==='stone'?'#ba9e7f':ashlar);
    panel(len/2,.052,base+.793,len,.068,trim);
    ledge(0,len,modern?.32:.235,top-.084,frame);
    if(!modern)panel(len/2,.053,top-.29,len,.08,trim);
    if(id==='ovt_487e7ccd84fa412e8efe1b89d7eaae54'){
      panel(len*.75,.04,(top+base)/2,len*.5,top-base,bone);
      for(let j=3;j<=6;j++)panel(j*len/6,.14,(top+base)/2,.23,top-base,bone);
    }
  }
  if(front&&(plan.bays||plan.dormers)){
    const dormers=plan.dormers??(bank||id==='osm_way_603306240'?3:townhouse||id==='osm_way_603306238'?1:0);
    const m=new Cards((points,colour)=>face(points.map(([x,y,z])=>point(x,y,z)),colour));
    for(let i=0;i<dormers;i++){
      const u=(i+.5)*len/dormers;
      face=piece(draw,capTravel);
      const cap=m.at(u,1.18,top+.15);
      cap.gable(1.84,3.52,1.93,.55,townhouse?trim:bone,'#c46244');
      cap.box(0,-.08,.72,1.26,.17,1.08,glass[0]);
      cap.box(0,-.18,.72,.084,.09,1.12,bone);
      cap.box(0,-.18,1.23,1.28,.09,.08,bone);
    }
    face=draw;
    const base=floorAt(len/2);
    for(let i=1;i<levels;i++)panel(len/2,.095,base+(top-base)*i/levels,len,.17,frame);
    if(bank||townhouse||pink){
      m.box(len/2,-.12,top-.4,len,.43,.36,bone);
      for(let i=.17;i<len;i+=.42)m.box(i,-.18,top-.62,.17,.28,.22,maple);
    }
  }
  if(front&&style>=7){
    panel(len/2,.085,top-.58,len,.18,trim);
    for(const x of [.2,len-.2])panel(x,.045,(top+floorAt(x))/2,.34,top-floorAt(x),frame);
  }
  if(simple&&local('end')<.2&&len<8)return;
  if(units){
    for(let i=1;i<units;i++){
      const x=len*i/units,h=top-floorAt(x);
      panel(x,.081,top-h/2,.27,h,bone);
    }
  }
  const step=Math.min(8,Math.max(1,levels));
  if(front&&modern&&!plan.bays){
    for(let i=1;i<step;i++)panel(len*.5,.087,top-(top-floorAt(len/2))*i/step,len,.23,frame);
  }
  const cadence=Math.max(1,Math.round((len-.52)/(pitch*(simple?1.29:1))));
  const measured=Object.values(observed??{}).sort((a,b)=>b.length-a.length)[0];
  const columns=front&&plan.bays?plan.bays[1]:measured?.length??cadence;
  for(let f=0;f<step;f++){
    face=piece(draw,[nx*2.15,ny*2.15,1.8+f*.42,.15]);
    const shop=store&&f===0;
    if(front&&pink&&f===levels-1)panel(len/2,.04,top-(top-floorAt(len/2))/(2*levels),len,(top-floorAt(len/2))/levels,bone);
    if(shop&&(bank||pink||townhouse)){
      // The bank has two narrow grilled end bays. The smaller shops have asymmetric doors.
      const openings=bank?[[.07,.075],[.22,.13],[.36,.123],[.505,.139],[.69,.2],[.93,.071]]:
        townhouse?[[.146,.146],[.538,.372],[.883,.107]]:
        [[.245,.343],[.55,.173],[.83,.133]];
      for(const [j,[pos,frac]] of openings.entries()){
        const x=len*pos,w=len*frac,ground=floorAt(x);
        const h=Math.min((top-ground)/step*.8,3.38);
        const grille=bank&&(j===0||j===openings.length-1);
        const door=townhouse?j===0:bank?j===3:j===2;
        const sill=bank&&!grille&&!door?.53:townhouse&&j===2?.55:0;
        const z=ground+(h+sill)/2;
        panel(x,.064,z,w+.32,h-sill+.36,bone);
        panel(x,.12,z,w,h-sill,grille?'#235b4d':door?trim:glass[j%glass.length]);
        if(grille){
          for(let k=-2;k<=2;k++)panel(x+w*k/6,.155,z,.058,h,maple);
          for(let k=1;k<7;k++)panel(x,.16,ground+h*k/7,w,.055,bone);
        }else if(door){
          panel(x,.158,z,.07,h,maple);
          panel(x,.162,z+h*.26,w,.07,bone);
          for(const side of [-1,1])panel(x+side*.12,.17,ground+1.06,.08,.28,bone);
        }else{
          panel(x,.152,ground+h*.79,w,.077,ink);
          if(pink||townhouse)panel(x,.16,z,.08,h-sill,ink);
          if(bank&&j===1)panel(x,.18,ground+h*.86,w,.36,'#9b4036');
        }
      }
      continue;
    }
    if(front&&band&&f>0){
      const base=top-(step-f)*(top-floorAt(len/2))/step;
      panel(len/2,.12,base-.12,len,.23,band);
    }
    const pattern=front&&plan.bays?undefined:observed?.[f];
    const count=units?units*3:pattern?.length??(front&&plan.bays?plan.bays[f?1:0]:
      shop?Math.max(1,Math.round(len/(3.8+1.4*seed('shop')))):
      f===0&&columns>2&&local('entrance')<.38?columns-1:columns);
    // Keep unknown floors aligned with visible upper-storey bays if the widths agree.
    const spacing=len/count;
    const door=Math.min(count-1,plan.door??Math.floor(seed('door')*count));
    const levelHeight=(top-floorAt(len/2))/step;
    if(levelHeight<1.6)return;
    const row=pattern??(count===measured?.length&&!(front&&plan.bays)?measured:undefined);
    for(let j=0;j<count;j++){
      const drift=local('sash/'+j+'/'+f);
      const offset=2.65+.95*drift;
      face=piece(draw,[nx*offset,ny*offset,2.1+f*.54,.16+drift*.10]);
      const x=row?row[j][0]*len:(j+.5)*spacing;
      const limit=Math.min(x*2,(len-x)*2,row&&j?(x-row[j-1][0]*len):spacing,
        row&&j+1<count?(row[j+1][0]*len-x):spacing)-.26;
      if(limit<.42)continue;
      const y=top-(step-f)*levelHeight;
      const ground=floorAt(x);
      const base=f?y:ground;
      const rh=y+levelHeight-base;
      if(rh<1.1)continue;
      const col=glass[Math.floor(local('glass'+j+':'+f)*glass.length)];
      if(plan.panels && j%5===1)panel(x,.036,base+rh/2,spacing*.97,rh,trim);
      const entry=!f&&(units?j%3===0:front&&j===door);
      if(entry||shop||works){
        const garage=works||plan.garage||(!plan.sash&&!plan.bays&&!shop&&spacing>3.1&&seed('garage')<.24);
        const w=Math.min(limit,garage?spacing*.84:shop&&!entry?spacing*(.64+.27*seed('display')):1.04+seed('doorWidth')*.7);
        const h=Math.min(rh*.81,garage?3.6:shop?3.13:2.56);
        panel(x,.064,base+h/2,w+.21,h+.24,frame);
        panel(x,.103,base+h/2,w,h,garage?(plan.garage?trim:'#a18971'):shop?col:trim);
        if(garage){
          for(let t=1;t<6;t++)panel(x,.14,base+t*h/6,w,.046,ink);
        }else if(shop){
          const transom=.69+.18*seed('transom');
          panel(x,.14,base+h*transom,w,.093,bone);
          if(entry){
            panel(x,.14,base+h*.5,.087,h,trim);
            panel(x,.15,base+.24,w,.46,trim);
          }else{
            if(w>3.1)panel(x,.14,base+h*transom/2,.075,transom*h,frame);
            panel(x,.145,base+.19,w,.38,frame);
          }
          if(seed('fascia')<.58)panel(x,.133,base+h+.08,w+.18,.24,trim);
          if(plan.awning&&j!==door){
            for(let t=0;t<7;t++){
              const l=x-w/2+t*w/7,r=l+w/7,c=t%2?bone:trim;
              face([point(l,-1,base+h-.44),point(r,-1,base+h-.44),point(r,-.12,base+h),point(l,-.12,base+h)],c);
              panel((l+r)*.5,1,base+h-.54,w/7,.2,c);
            }
          }
        }else{
          if(front){
            if(sash==='arched')arch(x,base+h,w,Math.min(.5,h*.16));
            for(const sign of [-1,1]){
              const u=x+sign*w*.217;
              panel(u,.118,base+h*.33,w*.336,h*.45,ink);
              panel(u,.129,base+h*.33,w*.28,h*.4,trim);
              panel(x+sign*(w*.5+.072),.132,base+h/2,.115,h,frame);
            }
            ledge(x-w*.57,x+w*.57,.28,base+.26,maple);
          }
          panel(x,.132,base+h*.76,w*.77,h*.3,col);
          panel(x,.15,base+h*.34,.06,h*.6,maple);
          panel(x+w*.29,.16,base+1,.095,.15,bone);
        }
        continue;
      }
      const balcony=sash!=='ribbon'&&f>0&&(units?j%3===1&&f===1:plan.panels?len>18&&[2,3].includes(j%5):front&&(plan.balconies?plan.balconies.includes(j):
        (modern?seed('bal'+j)<.57:f===1&&seed('rail')<.56&&(count<=2||j===door||seed('bal'+j)<.42))));
      const w=Math.min(limit,row?row[j][1]:bank?1.28:townhouse?1.13:pink?1.49:sash==='ribbon'?spacing*.9:sash==='paired'?width*1.22:width);
      const arched=front&&sash==='arched'&&!bank;
      const h=Math.min(rh*(arched?.61:.77),sash==='ribbon'?rh*.28:balcony?2.36:bank?(f===1?2.32:1.88):size);
      const z=balcony?base+h/2+.24:base+(sash==='ribbon'?.696:arched?.48:.53)*rh;
      panel(x,.055,z,w+.2,h+.2,frame);
      panel(x,.091,z,w,h,col);
      if(simple){panel(x,.13,z,.068,h,bone);continue;}
      const bar=rail==='iron'&&seed('darkFrames')<.37?trim:bone;
      if(front){
        // Chamfered wooden reveals catch the key light from opposite sides.
        for(const s of [-1,1]){
          const a=x+s*w*.5,b=a+s*.109;
          face([point(a,-.095,z-h/2),point(b,-.15,z-h/2-.09),point(b,-.15,z+h/2+.09),point(a,-.095,z+h/2)],s<0?maple:frame);
        }
        panel(x,.147,z+h*.5+.049,w+.21,.117,frame);
        panel(x,.099,z+h*.5-.045,w,.09,iron);
        if(arched)arch(x,z+h*.5,w,Math.min(.42,w*.25));
      }
      const panes=sash==='ribbon'?Math.max(3,Math.round(w/.72)):sash==='paired'&&w>1.3?3:
        sash==='hung'&&w<1.17?1:2;
      for(let k=1;k<panes;k++)panel(x+w*(k/panes-.5),.113,z,.058,h,bar);
      const bars=sash==='french'&&!bank&&!townhouse?[-.19,.17]:sash==='hung'?[.025]:modern||sash==='ribbon'?[]:[.19];
      for(const row of bars)panel(x,.12,z+row*h,w,.065,bar);
      if(bank||townhouse||id==='osm_way_603306237'){
        for(const v of [-.26,0])panel(x,.12,z+v*h,w,.053,bone);
        panel(x,.19,z+h*.5+.17,w+.41,.16,frame);
      }
      if(bank&&front&&f===1&&j>0&&j<count-1){
        const spring=z+h*.5+.35;
        for(let t=-3;t<=3;t++)panel(x+t*.16,.18,spring+.23-.024*t*t,.17,.13,maple);
      }
      if(shutters&&limit>w+.25){
        const leaf=Math.min(.46,(limit-w)/2);

        for(const s of [-1,1]){
          const u=x+s*(w/2+leaf/2+.12);
          panel(u,.15,z,leaf,h+.12,trim);
          if(front){
            panel(u,.159,z,leaf*.82,h*.9,iron);
            for(let k=0;k<6;k++)panel(u,.17,z+h*(k-2.5)*.15,leaf*.84,h*.128,trim);
          }
        }
      }else if(!bank&&!arched&&(pink||local('blind'+j+'f'+f)<(sash==='screen'?.85:.19))){
        const drop=h*(.18+.58*local('drop'+f+j));
        panel(x,.142,z+(h-drop)/2,w,drop,pink?bone:seed('blindColor')<.65?bone:trim);
      }
      const half=Math.min(limit/2+.06,w/2+.24);
      if(balcony){
        face=piece(draw,[nx*4.45,ny*4.45,2.3+f*.56,.25+drift*.068]);
        const d=rail==='slab'?1.07:rail==='gallery'?.94:pink&&f>1?.23:seed('depth'+j)<.37?.27:.64,low=z-h/2-.08;
        const span=(rail==='gallery'||rail==='slab')?Math.min(x,len-x,spacing*.5):pink?(f===1?spacing/2:half):Math.min(limit/2+.1,half+.39);
        ledge(x-span,x+span,d,low,frame);
        panel(x,d,low+.86,2*span,.087,rail==='stone'?bone:iron);
        if(pink&&f===1){
          panel(x,d+.08,low+.11,span*1.72,.24,'#ad684a');
          panel(x,d+.09,low+.33,span*1.68,.22,'#708145');
        }
        if(plan.panels){
          for(let row=1;row<=4;row++)panel(x,d,low+.17*row,span*2,.063,maple);
          for(let k=-1;k<=1;k++)panel(x+k*span,d,low+.42,.075,.84,ink);
        }else if(rail==='slab'){
          panel(x,d,low+.35,2*span,.7,band??frame);
          if(band){
            panel(x,d+.03,low+.73,2*span,.086,bone);
            for(const sign of [-1,1]){
              const u=x+sign*span;
              face([point(u,0,low),point(u,-d,low),point(u,-d,low+.72),point(u,0,low+.72)],band);
            }
          }
        }
        else {
          const n=Math.min(16,Math.max(5,Math.round(span*9)));
          panel(x,d,low+.13,2*span,.069,rail==='stone'?maple:iron);
          for(let t=0;t<=n;t++){
            const u=x-span+2*span*t/n;
            panel(u,d,low+.41,rail==='stone'?.118:.041,.83,rail==='stone'?bone:iron);
            if(rail==='stone')panel(u,d+.018,low+.63,.168,.13,frame);
          }
          if(rail==='iron')panel(x,d+.012,low+.69,span*2,.054,iron);
        }
        for(const sign of [-1,1]){
          const u=x+sign*span;
          face([point(u,0,low+.81),point(u,-d,low+.81),point(u,-d,low+.91),point(u,0,low+.91)],ink);
        }
      }else ledge(x-half,x+half,.216,z-h/2-.085,frame);
      if(!arched&&!modern&&seed('lintel')<.48)panel(x,.17,z+h/2+.15,half*2,.16,frame);
    }
  }
}

// The arcaded gallery is confined to the museum end of the north wing.
export function abbeyWing(north:boolean,len:number,top:number,floorAt:(x:number)=>number,point:WallPoint,face:Face,
  paving:(x:number,y:number)=>number=floorAt){
  const m=new Cards((points,color)=>face(points.map(([x,y,z])=>point(x,y,z)),color));
  const n=north?20:18,span=len/n;
  const g=floorAt(len/2),height=top-g;
  const limestone='#d5c8b3',rail='#343d3a',belt=g+height*.57;
  m.box(len/2,-.12,top-.54,len,.68,.52,limestone);
  m.box(len/2,-.08,belt-.32,len,.52,.25,limestone);
  for(let i=0;i<n;i++){
    const x=(i+.5)*span,base=floorAt(x);
    const arcade=north&&i<5;
    for(let f=arcade?1:0;f<2;f++){
      const w=f?1.6:1.22,h=f?Math.min(3.05,top-belt-2.23):2.32;
      const z=f?belt:g+height*.17;
      m.box(x,-.1,z-.18,w+.43,.23,h+.42,limestone);
      m.box(x,-.25,z,w,.16,h,'#353b38');
      m.box(x,-.36,z,.07,.07,h,bone);
      for(let k=1;k<4;k++)m.box(x,-.35,z+h*k/4,w,.08,.063,ashlar);
      m.box(x,-.19,z+h+.29,w+.84,.53,.2,bone);
      m.box(x,-.21,z-.32,w+.74,.6,.21,bone);
      if(f){
        m.box(x,-.14,z+h+.49,1.35,.33,.72,limestone);
        m.box(x,-.31,z+h+.52,1.04,.05,.53,bone);
        m.box(x,-.5,z+.75,w+.2,.09,.095,rail);
        for(let k=-4;k<=4;k++)m.box(x+k*.21,-.51,z-.14,.052,.09,.9,rail);
      }
    }
    if(arcade){
      const spring=g+height*.32,r=span*.39;
      const arch:Point[]=[point(x-r,-.13,base),point(x+r,-.13,base)];
      for(let k=0;k<=14;k++){
        const a=k*Math.PI/14;
        arch.push(point(x+r*Math.cos(a),-.13,spring+r*Math.sin(a)));
      }
      face(arch,ink);
      // Wedge-shaped limestone blocks around the portaria's round arches.
      const voussoir=(j:number,radius:number)=>{
        const a=j*Math.PI/14;
        return point(x+radius*Math.cos(a),-.46,spring+radius*Math.sin(a));
      };
      for(let j=0;j<14;j++){
        face([voussoir(j,r),voussoir(j,r+.34),voussoir(j+1,r+.34),voussoir(j+1,r)],j%2?limestone:bone);
      }
      m.box(x,-.46,spring+r-.12,.41,.19,.63,bone);
      m.box(i*span,-.24,base,span*.21,.65,spring-base,ashlar);
      m.box(i*span,-.35,spring-.19,span*.32,.8,.41,bone);
    }
    if(i===0||i%5===0||i===n-1){
      const u=i===n-1?len-.45:Math.max(.45,i*span);
      m.box(u,-.29,base,.88,.73,top-base,limestone);
      m.box(u,-.22,top-.84,1.31,1,.6,limestone);
      m.round(u,-.18,top,.58,.36,.88,bone);
      m.round(u,-.18,top+.88,.45,.05,2.24,limestone);
    }
  }
  if(north)arcadeStairs(new Cards((ps,c)=>face(ps.map(([x,y,z])=>point(x,y,z)),c,baseTravel)),span*5,paving);
}

// The 8 m terrain cells mix the arcade landing and the open forecourt.
// Grade just these four rows before creating terrain, paths or model anchors.
export function gradeArcade(grid:TerrainGrid){
  if(grid.cols!==393||grid.rows!==481||grid.stepM!==8)return;
  for(let y=32;y<=56;y+=8){
    for(const x of [-128,-120,-112]){
      const i=(y+1760)/8*grid.cols+(x+1680)/8;
      grid.elevationsM[i]=-2.92+(48-y)*.003+Math.max(0,x+120)*.19;
    }
  }
}

// The museum entrance is at the downhill end of an 86 m frontage.
// Establish the first tread at the toe and bury every riser below its own strip.
export function arcadeProfile(width:number,paving:(x:number,y:number)=>number){
  const toe=-8.95,rise=.16;
  const samples=(v:number)=>Array.from({length:13},(_,i)=>paving(width*i/12,v));
  const edge=samples(toe);
  const first=Math.min(...edge)+.31;
  const landing=Math.max(Math.max(...edge)+1.71,Math.max(...samples(0))+.35);
  const count=Math.max(9,Math.ceil((landing-first)/rise));
  const run=6.57/count;
  return {toe,first,rise,count,run,samples};
}
export function arcadeStairs(m:Cards,width:number,paving:(x:number,y:number)=>number){
  const {toe,first,rise,count,run,samples}=arcadeProfile(width,paving);
  for(let i=0;i<=count;i++){
    const front=toe+i*run,back=i===count?.08:front+run;
    const z=first+i*rise;
    const foot=Math.min(z-.3,...samples(front),...samples((front+back)/2),...samples(back))-.38;
    m.box(width/2,(front+back)/2,foot,width,back-front,z-foot-.066,ashlar);
    m.box(width/2,(front+back)/2-.024,z-.066,width+.07,back-front+.048,.066,bone);
  }
}
