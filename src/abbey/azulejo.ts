import * as T from 'three';

// Original pen drawings in two cobalt washes, printed on a 12 × 8 tile panel.
export function azulejo(scene:number){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=512;
  const c=canvas.getContext('2d')!;
  const ink='#214974',wash='#819ec5',paper='#fffdf2',mist='#d4e4ee';
  const rect=(color:string,x:number,y:number,w:number,h:number)=>{
    c.fillStyle=color;c.fillRect(x,y,w,h);
  };
  function line(color:string,width:number,...pts:number[]){
    c.beginPath();c.strokeStyle=color;c.lineWidth=width;
    c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
  function leaf(x:number,y:number,r:number,a:number,color:string){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,r*.44,r,a,0,Math.PI*2);c.fill();
  }
  rect(paper,0,0,768,512);
  for(let i=0;i<35;i++){
    const x=i*20+52,y=245+Math.sin(i*.27)*39;
    line(mist,14,x-20,y+65,x,y,x+18,y+59);
    for(let j=0;j<4;j++)line(wash,1.3,x,y+4+j*9,x-16,y+45+j*7);
    for(let j=0;j<3;j++)line(j?wash:ink,2,x,384+j*14+Math.cos(i)*8,x+12,381+j*14+Math.sin(i)*8,x+27,383+j*14);
  }
  function tower(x:number,y:number,w:number){
    rect(paper,x-w/2,y,w,357-y);
    rect(mist,x,y,w/2,357-y);
    for(let t=y+7;t<350;t+=8)line(wash,1.8,x+4,t,x+w/2,t-3);
    line(ink,4,x-w/2,357,x-w/2,y,x+w/2,y,x+w/2,357);
    for(let j=0;j<4;j++)rect(ink,x-w/2+j*w*.29,y-13,w*.14,15);
    for(const s of [-1,1])rect(ink,x+s*w/5-4,y+28,8,31);
    rect(ink,x-w/2-5,y+9,w+10,5);
  }
  if(scene===1){
    for(const [x,y] of [[255,135],[493,184]]){
      line(ink,6,x,y-28,x,345);
      line(ink,4,x-88,y+23,x+85,y+5,x+101,301,x-78,301,x-88,y+23);
      rect(mist,x-75,y+25,154,270-y);
      for(let j=0;j<10;j++)line(wash,2,x-75+j*6,y+27,x-60+j*6,290);
      rect(ink,x-6,y+41,12,71);rect(ink,x-30,y+63,60,13);
      line(ink,12,x-111,308,x-80,351,x+79,351,x+106,307);
      line(wash,13,x-100,323,x+96,323);
      line(ink,6,x,y-27,x+56,y-21,x,y-12);
    }
  }else{
    for(let j=-3;j<=3;j++)tower(384+j*66,272,66);
    tower(384,scene?177:133,114);
    for(const s of [-1,1])tower(384+s*182,192,87);
    leaf(384,322,46,0,ink);
    if(scene){
      for(const s of [-1,1])line(ink,7,384+s*226,182,384+s*182,106,384+s*138,182);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        leaf(384+21*Math.sin(a),239+21*Math.cos(a),17,-a,ink);
      }
    }else line(ink,5,384,126,384,70,432,85,384,99);
  }
  for(const s of [-1,1]){
    const x=384+293*s;
    line(ink,7,x,381,x+9*s,284,x-11*s,197);
    for(let i=0;i<45;i++)leaf(x+Math.sin(i*4.1)*i,190+Math.cos(i*4.1)*i*1.6,22,i*.6,i%2?ink:wash);
    for(let i=0;i<5;i++){
      const u=384+s*(58+i*33),v=102+16*Math.sin(i+scene);
      line(ink,3,u-12,v,u,v+7,u+13,v-2);
    }
  }
  for(let y=0;y<8;y++)for(let x=0;x<12;x++){
    if(x&&x<11&&y&&y<7)continue;
    const u=x*64+32,v=y*64+32;
    rect(ink,u-32,v-32,64,64);rect(paper,u-27,v-27,54,54);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      leaf(u+14*Math.sin(a),v+14*Math.cos(a),12,-a,j%2?wash:ink);
    }
  }
  for(let i=0;i<12;i++){
    rect('#b9b8ad',i*64,0,2,512);rect('#b9b8ad',0,i*64,768,2);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
