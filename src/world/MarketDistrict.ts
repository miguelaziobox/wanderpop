import type {BuildingRecord} from '@/schemas/citySchema';
import type {LocalGeoProjection} from '@/geo/projections';
import type {Frontage} from './Frontage';
import type {Rings} from './PaperFootprint';
import {pedroLots,westStub,eastAnchor} from './PedroQuarter';
import {streetRows,riverHall,northRow,terminal} from './AlcobacaRows';

// Alcobaça only. Heights are interpreted eaves, not the height of the highest
// DSM return on a parcel. Footprints use the same local metres as StreetLots.
export type Block = {
  chunk:string; slot:number; height:number; plan:Frontage; outline?:Rings[0];
  garden?:number; slope?:number; base?:number;
};
export const blocks:Record<string,Block>={...pedroLots,...streetRows};
function villa(id:string,chunk:string,slot:number,front:number,height:number,garden:number,
  tile:string,trim:string,plan:Partial<Frontage>,outline?:Rings[0]){
  blocks[id]={chunk,slot,height,garden,outline,slope:.32,plan:{
    front,floors:2,roof:'hip',paint:'#fff6e2',trim,tile,shutters:true,garage:true,
    sash:'paired',bays:[3,4],rail:'gallery',balconies:[],...plan
  }};
}
// The white return on the bend is visible in the street panoramas, absent
// from the older orthophoto. Its placement and garden depth are estimates.
villa('camoes_bend','c_0_5',-1,0,8.35,3.8,'#99523b','#553937',
  {floors:3,roof:'gable',balconies:[0,1,2,3],door:1},[[29,586],[35,573],[47,578.5],[41,591.5]]);
villa('ovt_5505260bd91f4da685cb5443a6bbf567','c_0_5',1,1,5.65,4.2,'#b65532','#553c30',
  {paint:'#f9e3bb',sash:'arched',balconies:[0,1,2],door:3,bays:[4,4]});
villa('ovt_d898b2d9878a4d59a181e91118d36335','c_0_5',2,1,5.8,2.1,'#c46b47','#944f33',
  {door:2,balconies:[0,1,2],shutters:false});
villa('ovt_333ef99e9a3a4a059b978576a30c2702','c_0_5',0,0,5.45,1.8,'#79574a','#624333',
  {door:0,bays:[3,3],balconies:[0,1,2],rail:'iron',paint:'#fff0cd'});
villa('ovt_f0890707af33487088d07700b28bf075','c_1_5',5,2,5.95,2.8,'#c36242','#774432',
  {roof:'cross',bays:[4,5],door:3,balconies:[0,1],garage:false});
villa('ovt_801686cef5e04ef58a4d335fbd60dfd6','c_1_5',4,3,7.85,3.1,'#af5b40','#483931',
  {floors:3,bays:[4,5],rail:'slab',balconies:[0,1,3],door:1});
villa('ovt_c246365d5eda45c0aeb01acb4dda4d60','c_1_5',3,2,6.45,3.9,'#876050','#62443b',
  {door:1,balconies:[0,1,2],shutters:false,paint:'#f4ede0'});
villa('ovt_b78d44be9693429998d5b84964c2fdd3','c_1_5',6,1,7.65,3.5,'#ac593c','#783f31',
  {floors:3,bays:[3,3],door:0,balconies:[0],rail:'stone'});

// The original outline joins the low row on Brilhante, the glass entrance
// and the much taller rear building. Split along the changes in roof level.
// Edge indices for the western shops refer to the cut rings in alcobacaSetbacks.
blocks.lid_85={chunk:'c_0_2',slot:5,height:12.9,
  plan:{front:18,floors:4,roof:'flat',shop:true,bays:[3,4],paint:'#e9c888',trim:'#95632f',
    rail:'gallery',sash:'paired',balconies:[2,3],blind:[0,2,3,7,16,17]}};
blocks.lid_95={chunk:'c_0_2',slot:8,height:7.25,
  plan:{front:2,floors:2,shop:true,bays:[5,6],paint:'#fff3df',trim:'#836452',
    rail:'iron',sash:'paired',balconies:[3],roof:'gable',tile:'#be6643',blind:[1,3]}};
const market='ovt_8232f9ed3a6a4d1b8cbc96e3bb29c94e';
blocks[market]={chunk:'c_1_2',slot:1,height:6.15,slope:.27,
  outline:[[121.5,194.23],[164.56,200.66],[163.05,210.81],[120,204.38]],
  plan:{front:2,floors:2,shop:true,bays:[11,14],paint:'#e3c696',roof:'gable',tile:'#b96240',
    trim:'#947257',sash:'paired',balconies:[],blind:[1,3]}};
blocks.brilhante_end={chunk:'c_1_2',slot:-1,height:8.25,
  outline:[[111.07,192.67],[121.5,194.23],[120,204.38],[109.56,202.82]],
  plan:{front:2,floors:3,shop:true,sash:'paired',bays:[3,3],paint:'#f4dbae',roof:'gable',tile:'#b45b32',
    trim:'#8c5734',rail:'iron',balconies:[1],blind:[1]}};
blocks.brilhante_pharmacy={chunk:'c_1_2',slot:-1,height:6.35,
  outline:[[164.56,200.66],[173.01,201.92],[171.49,212.06],[163.05,210.81]],
  plan:{front:2,floors:2,shop:true,bays:[2,3],paint:'#f6e5c6',roof:'gable',tile:'#ae573c',
    trim:'#346951',sash:'paired',balconies:[],blind:[1,3]}};
blocks.brilhante_glass={chunk:'c_1_2',slot:-1,height:13.6,
  outline:[[173.01,201.92],[191.48,204.68],[189.83,215.71],[177.1,213.81],[176.97,214.72],[171.23,213.86]],
  plan:{front:2,floors:4,roof:'flat',paint:'#ded8c4',sash:'ribbon',blind:[0,1,2,3,4,5]}};
blocks.brilhante_rear={chunk:'c_1_2',slot:-1,height:23.6,
  outline:[[166.03,190.75],[188.9,194.17],[189.34,191.24],[212.09,194.62],[212.45,192.15],
    [221.01,193.43],[218.24,211.98],[219.82,212.21],[220.66,206.58],[225.84,207.36],
    [224.56,215.91],[213.75,214.3],[214.3,210.62],[205.3,209.27],[204.82,212.42],
    [190.63,210.31],[191.48,204.68],[173.01,201.92],[164.56,200.66]],
  plan:{front:16,floors:7,roof:'flat',paint:'#f6eddb',trim:'#803d32',sash:'paired',balconies:[1,2]}};
blocks.lid_91={chunk:'c_2_2',slot:6,height:17.2,
  plan:{front:0,floors:5,roof:'flat',shop:true,bays:[6,7],paint:'#fff0d6',trim:'#75463f',
    rail:'gallery',sash:'paired',balconies:[1,2,4,5]}};

export const gafa='osm_way_278570748';
blocks[gafa]={chunk:'c_2_2',slot:2,height:24.6,
  plan:{front:7,floors:8,blind:[0,6,7],roof:'flat',paint:'#fff9eb',trim:'#414147',sash:'paired'}};
// Remove the narrow LiDAR spur across the Gafa facade. The blue building
// occupies just the interval between the two party walls.
blocks.lid_67={chunk:'c_2_2',slot:5,height:20.55,
  outline:[[269.36,296.91],[273.72,286.45],[288.59,292.17],[283.5,304.77]],
  plan:{front:3,floors:7,shop:true,blind:[0,2],paint:'#a7c7d1',trim:'#557687',sash:'paired',
    bays:[3,4],rail:'gallery',balconies:[0,1,3],roof:'flat'}};
for(const [i,paint] of ['#aec4ce','#a7aa8b','#e0dcce','#c5c6b7','#d6b7a3','#cad7cf'].entries()){
  const id='osm_way_'+[863755858,863755857,863755856,863755859,863755860,863755861][i];
  blocks[id]={chunk:i?'c_3_3':'c_2_3',slot:[0,1,0,2,3,4][i],height:19.65,slope:.19,
    plan:{front:3,floors:7,roof:'hip',tile:i%2?'#b46c51':'#af6547',shop:true,bays:[4,5],sash:'paired',rail:'gallery',
      balconies:i%2?[1,2,4]:[0,2,3],blind:[0,2],paint,trim:'#736554'}};
}

// Only records prepared for Alcobaça carry this tag. LiDAR IDs are city-local.
const district=Symbol('Alcobaça market district');
type DistrictRecord=BuildingRecord & {[district]?:Block};
export const districtBlock=(record:DistrictRecord)=>record[district];

function fitted(record:BuildingRecord,id:string,p:LocalGeoProjection):DistrictRecord{
  const {height,outline,plan,base=0}=blocks[id];
  const result:DistrictRecord={...record,id,[district]:blocks[id],heightM:height,heightSource:'estimated',floors:plan.floors,
    heightMethod:'Alcobaça street interpretation',roofType:plan.roof==='cross'?'complex':plan.roof??record.roofType};
  if(streetRows[id])result.sourceRefs=[...(record.sourceRefs??[]),'Mapillary street interpretation (Oct 2019)'];
  if(!outline)return result;
  result.minHeightM=base;
  if(pedroLots[id])result.sourceRefs=['DGT Orto 2018','Mapillary street interpretation'];
  if(record.id===terminal&&id!==terminal){
    delete result.name;
    result.sourceRefs=['DGT LiDAR 2024','Mapillary street interpretation (Oct 2019)'];
  }
  result.footprintSource='manual';
  delete result.osmType;
  delete result.lidarCheck;
  const project=(x:number,y:number):[number,number]=>{
    const {lon,lat}=p.localToLonLat(x,y);
    return [lon,lat];
  };
  let twiceArea=0,cx=0,cy=0;
  outline.forEach(([x,y],i)=>{
    const [u,v]=outline[(i+1)%outline.length],area=x*v-y*u;
    twiceArea+=area;cx+=(x+u)*area;cy+=(y+v)*area;
  });
  result.areaM2=twiceArea/2;
  result.centroid=project(cx/(3*twiceArea),cy/(3*twiceArea));
  result.footprint=[outline.map(([x,y])=>project(x,y))];
  return result;
}

// Derive the streamed solids and the overview used by walking, camera and
// balloon collision from one schedule. Keep the original data files intact.
export function districtBuildings(records:BuildingRecord[],projection:LocalGeoProjection){
  const result=records.map(b=>blocks[b.id]?fitted(b,b.id,projection):b);
  const anchor=records.find(b=>b.id===market||b.id==='ovt_5505260bd91f4da685cb5443a6bbf567'
    ||b.id===westStub||b.id===eastAnchor||b.id===northRow||b.id===riverHall||b.id===terminal);
  if(anchor)for(const [id,b] of Object.entries(blocks)){
    if(b.slot<0&&b.chunk===anchor.chunkId)result.push(fitted(anchor,id,projection));
  }
  return result;
}

export function districtOverview(data:Record<string,[number,number,Rings][]>){
  for(const {chunk,slot,height,outline,base=0} of Object.values(blocks)){
    const group=data[chunk];
    if(!group)continue;
    if(slot<0&&outline)group.push([height,base,[outline]]);
    else if(group[slot]){
      group[slot][0]=height;
      if(outline)group[slot][2]=[outline];
    }
  }
}
