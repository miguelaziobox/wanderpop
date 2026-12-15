// Limit rasterisation cost on high-density phones and tablets. Keep the
// map camera, pointer coordinates and other browser UI in CSS pixels.
export function density(width:number,height:number,dpr:number,touch:boolean,cores:number){
  const limited=cores>0&&cores<=4;
  const budget=limited?1_050_000:touch?1_650_000:4_000_000;
  const cap=limited?1.25:touch?1.65:2;
  const ratio=Math.sqrt(budget/Math.max(1,width*height));
  return Math.min(dpr,cap,Math.max(1,Math.floor(ratio*10)/10));
}
export function mapDensity(){
  return density(innerWidth,innerHeight,devicePixelRatio||1,matchMedia('(pointer: coarse)').matches,navigator.hardwareConcurrency);
}
