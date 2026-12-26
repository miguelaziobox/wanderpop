// Limit rasterisation cost on high-density phones and tablets. Keep the
// map camera, pointer coordinates and other browser UI in CSS pixels.
export function density(width:number,height:number,dpr:number,touch:boolean,cores:number){
  const limited=cores>0&&cores<=4;
  const budget=touch?(limited?720_000:960_000):limited?1_050_000:4_000_000;
  const cap=limited?1.25:touch?1.5:2;
  const ratio=Math.sqrt(budget/Math.max(1,width*height));
  return Math.min(dpr,cap,Math.max(touch?.75:1,Math.floor(ratio*20)/20));
}
export function touchDisplay(){
  return matchMedia('(pointer: coarse), (any-pointer: coarse) and (hover: none)').matches;
}
export function mapDensity(){
  return density(innerWidth,innerHeight,devicePixelRatio||1,touchDisplay(),navigator.hardwareConcurrency);
}
