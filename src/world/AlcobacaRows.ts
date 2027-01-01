import type {Block} from './MarketDistrict';
import type {Frontage} from './Frontage';

// Alcobaça, October 2019 street views. Eaves, paint and party lines are
// estimates. Retain the outer line of the street setbacks and the rear yards.
export const northRow='ovt_370b9e3b882c4d8dbb69807aa2b11bdc';
export const southRow='ovt_e4197104c78b4e7a873fb82f388bd083';
export const riverHall='ovt_5b6c51422e3e4afba8794a11977d17b1';
export const streetRows:Record<string,Block>={};
streetRows.osm_way_1120555576={chunk:'c_7_5',slot:0,height:5.25,slope:.48,
  plan:{front:1,floors:1,paint:'#faf0da',trim:'#81715c',roof:'gable',tile:'#ae5338',
    shop:false,sash:'arched',blind:[1,3]}};

// Rua Dr. Afonso Lopes Vieira. The tall dwellings are at the bridge end.
// The long low fronts and the pointed entrance have their own card details.
const tiled={roof:'gable',tile:'#b75436',sash:'paired',shutters:false} as const;
streetRows[northRow]={chunk:'c_-2_3',slot:4,height:4.55,slope:.17,
  outline:[[-134.326,379.486],[-144.824,377.661],[-140.3,351.633],[-86.25,362.754],
    [-89.262,374.566],[-121.888,368.877],[-122.661,373.352],[-128.129,372.395],[-127.27,367.486],[-132.086,366.651]],
  plan:{...tiled,front:2,floors:1,paint:'#eec47c',trim:'#455b53',blind:[2,3],balconies:[]}};
streetRows[southRow]={chunk:'c_-2_3',slot:5,height:4.72,slope:.16,
  plan:{...tiled,front:9,floors:1,paint:'#f0bf67',trim:'#6e5948',blind:[9],balconies:[]}};
streetRows.vieira_mint={chunk:'c_-2_3',slot:-1,height:9.35,
  outline:[[-86.25,362.754],[-74.25,365.223],[-75.631,371.638],[-76.721,377.894],[-89.459,375.679],[-89.262,374.566]],
  plan:{front:0,floors:3,roof:'flat',paint:'#c3dac9',trim:'#58655d',bays:[5,5],door:1,sash:'arched',rail:'slab',balconies:[1],blind:[1,5]}};
streetRows.vieira_bridge={chunk:'c_-2_3',slot:-1,height:12.45,
  outline:[[-74.25,365.223],[-54.945,369.195],[-57.442,383.55],[-66.481,381.98],[-65.004,373.486],[-75.631,371.638]],
  plan:{...tiled,front:0,floors:4,paint:'#efc1aa',trim:'#78604d',bays:[5,6],garage:true,door:0,rail:'gallery',balconies:[1,2,4,5],blind:[5]}};
streetRows[riverHall]={chunk:'c_-1_3',slot:3,height:10.45,slope:.23,
  outline:[[-20.223,386.711],[-10.841,401.228],[-9.854,401.395],[-41.27,407.273],[-40.515,402.931],
    [-42.652,391.265],[-48.24,390.296],[-45.382,373.764],[-39.562,372.64],[-27.464,374.877],[-27.305,375.724],[-28.944,385.208]],
  plan:{...tiled,front:8,floors:2,paint:'#fff3df',trim:'#886350',blind:[0,8,9,10,11],balconies:[]}};
streetRows.vieira_rose={chunk:'c_-1_3',slot:-1,height:6.95,
  outline:[[-25.176,375.423],[1.833,380.923],[-.142,392.376],[-2.367,399.607],[-10.841,401.228],
    [-20.223,386.711],[-19.914,384.93],[-25.391,383.984],[-26.06,380.499]],
  plan:{front:0,floors:2,roof:'flat',paint:'#da8e92',trim:'#f9e3ca',bays:[8,8],door:4,sash:'paired',rail:'gallery',balconies:[3,4,5],blind:[4]}};
streetRows.ovt_559de3f5d7dc40589d8ba9778b938a21={chunk:'c_-1_3',slot:2,height:4.15,
  plan:{...tiled,front:3,floors:1,bays:[4,4],door:2,garage:true,paint:'#fff0db',trim:'#895a3b',balconies:[]}};
streetRows.ovt_9bf252dc08b54a618337cf042bd4ed67={chunk:'c_-1_3',slot:4,height:12.85,
  plan:{front:0,floors:4,roof:'flat',paint:'#fff4df',trim:'#aa783e',shop:true,bays:[7,7],sash:'screen',rail:'gallery',balconies:[0,1,5,6]}};

// Rua do Castelo, west to east. Keep the surveyed party walls blind.
function house(suffix:number,slot:number,front:number,height:number,blind:number[],paint:string,trim:string,
  bays:[number,number],door:number,plan:Partial<Frontage>={}){
  streetRows['osm_way_112031'+suffix]={chunk:suffix===1682?'c_-3_2':'c_-4_2',slot,height,slope:.25,
    plan:{...tiled,front,floors:2,blind,paint,trim,bays,door,rail:'iron',balconies:[],...plan}};
}
house(1661,8,4,5.65,[5],'#fff4df','#8b443d',[1,1],0,{garage:true});
house(1660,7,2,5.75,[1,3],'#fff4df','#90443c',[2,2],0);
house(1659,6,3,5.85,[2,4],'#e1d3bb','#684c42',[1,1],0);
house(1656,3,2,9.25,[1,3],'#f4d791','#554842',[3,2],0,{floors:3,roof:'flat',rail:'gallery',balconies:[1]});
house(1657,4,1,9.05,[0,2],'#eedfca','#836853',[2,2],1,{floors:3,roof:'flat',rail:'slab',balconies:[1]});
house(1658,5,1,6.12,[0],'#d6e5d7','#26493e',[3,3],1,{garage:true,balconies:[0,1,2],sash:'french'});
house(1654,1,0,5.35,[5,6,7],'#ddd0b9','#664839',[2,2],0);
house(1655,2,7,6.12,[0,1,2],'#fff3dc','#c7bca9',[2,3],1,{garage:true});
house(1679,11,1,3.55,[2],'#fff7e4','#684532',[2,2],1,{floors:1,roof:'flat'});
house(1680,12,1,6.62,[0,2],'#686b6a','#483d35',[2,2],0,{roof:'flat',rail:'gallery',balconies:[1]});
house(1681,13,1,6.28,[0,2],'#fff5df','#653733',[3,3],2,{balconies:[1],sash:'french'});
house(1682,1,1,6.48,[0],'#f9dfab','#e5dac4',[4,5],3,{garage:true,roof:'flat',balconies:[3,4]});
streetRows.lid_78={chunk:'c_-3_2',slot:6,height:6.86,slope:.16,
  plan:{...tiled,front:3,floors:2,paint:'#f4e3c9',trim:'#295446',blind:[3,4,6],balconies:[]}};

// Avenida Manuel da Silva Carolino, opposite the bus terminal.
export const terminal='osm_way_276655841';
// Avenida dos Combatentes. Metres along the north carriageway and towards
// the station. Roof breaks and rear limits estimated from DGT MDS-MDT (2024).
export function combatentesPoint(u:number,v:number):[number,number]{
  return [221.23+.9185*u-.3957*v,83.51+.3957*u+.9185*v];
}
const avenueLot=(left:number,right:number,back:number)=>[
  combatentesPoint(left,7.1),combatentesPoint(right,7.1),combatentesPoint(right,back),combatentesPoint(left,back)];
const avenueBlock={chunk:'c_2_1',slot:-1,slope:.23};
streetRows.combatentes_blue={...avenueBlock,height:16.4,outline:avenueLot(4,21,19.2),
  plan:{...tiled,front:0,floors:5,bays:[3,6],balconies:[0,5],rail:'iron',paint:'#bed4df',
    trim:'#415267',shop:true,door:1,blind:[1]}};
streetRows.combatentes_coral={...avenueBlock,height:13.15,outline:avenueLot(21,38,20),
  plan:{...tiled,front:0,floors:4,bays:[5,6],balconies:[2,3],rail:'gallery',paint:'#df8974',
    trim:'#623e36',shop:false,door:2,blind:[1,3]}};
streetRows.combatentes_cream={...avenueBlock,height:13.4,outline:avenueLot(38,54,20),
  plan:{...tiled,front:0,floors:4,bays:[4,6],balconies:[2,3],rail:'gallery',paint:'#f6e2ba',
    trim:'#655046',shop:true,door:0,blind:[1,3]}};
streetRows.combatentes_corner={...avenueBlock,height:16.65,
  outline:[combatentesPoint(54,7.1),combatentesPoint(66.9,7.1),combatentesPoint(68.3,8.5),
    combatentesPoint(68.3,26.5),combatentesPoint(54,26.5)],
  plan:{...tiled,roof:'hip',front:0,floors:5,bays:[4,4],balconies:[1,2],rail:'slab',band:'a04b42',
    paint:'#f7ebd1',trim:'#695044',shop:true,door:3,blind:[1,2,4]}};
streetRows[terminal]={chunk:'c_2_1',slot:0,height:8.1,slope:.11,
  plan:{front:2,floors:1,paint:'#e1c59c',trim:'#905844',roof:'gable',tile:'#bba28a',
    shop:false,sash:'ribbon',blind:[2,3]}};
streetRows.lid_128={chunk:'c_2_1',slot:3,height:18.9,
  plan:{front:3,floors:6,paint:'#fff9eb',trim:'#544d46',roof:'flat',shop:true,
    sash:'paired',bays:[13,14],rail:'slab',band:'f6efdb',balconies:[0,1,2,4,5,6,8,9,10,11,12],blind:[2,6,8,9,16]}};
streetRows.lid_101={chunk:'c_2_2',slot:7,height:14.85,
  plan:{front:18,floors:5,paint:'#dbc6ab',trim:'#6b5144',roof:'flat',shop:true,
    sash:'paired',bays:[4,6],rail:'gallery',balconies:[0,1,3,4],blind:[16,17]}};

// Rua Cândido dos Reis, from the lower garages to the pink balcony row.
// Front indices follow the fitted rings and all party walls remain blank.
function reis(suffix:number,slot:number,front:number,height:number,blind:number[],paint:string,
  trim:string,bays:[number,number],door:number,plan:Partial<Frontage>={}){
  const id=suffix===503776081?'osm_way_503776081':'osm_way_112031'+suffix;
  streetRows[id]={chunk:suffix===1670?'c_-4_0':[1669,1673].includes(suffix)?'c_-3_0':'c_-3_1',
    slot,height,slope:.24,plan:{...tiled,front,floors:2,blind,paint,trim,bays,door,shop:false,
      rail:'iron',balconies:[],...plan}};
}
reis(1670,2,1,9.61,[],'#e1c9a6','#774d36',[4,4],1,{floors:3,sash:'french',balconies:[0,1,2,3]});
reis(1669,5,6,6.25,[],'#e9d4bc','#574338',[6,6],4,{garage:true,roof:'flat',shutters:true});
reis(1668,3,1,9.34,[2],'#fff4e6','#32564a',[2,2],0,{floors:3,garage:true,balconies:[0,1],rail:'gallery'});
reis(503776081,0,1,3.05,[0],'#fff5df','#b9ac9d',[1,1],0,{floors:1,garage:true,roof:'flat'});
reis(1666,1,1,6.7,[],'#eddcca','#504235',[2,2],0,{sash:'french',balconies:[1]});
reis(1667,2,2,9.9,[3],'#e8dccb','#53473d',[4,4],1,{floors:3,garage:true,balconies:[0,1,2,3],rail:'gallery'});
reis(3953,7,6,6.66,[4,7],'#fff1d9','#563b31',[3,3],0,{garage:true,shutters:true,balconies:[1,2],rail:'gallery'});
reis(3954,8,4,6.08,[3,5],'#a7acaa','#4a514f',[2,2],1,{balconies:[0,1],rail:'gallery',roof:'flat'});
reis(3955,9,1,6.11,[0,2],'#f9f1dc','#49342c',[3,3],0);
reis(3956,10,5,9.3,[4,6],'#df968e','#704137',[3,4],1,{floors:3,garage:true,rail:'gallery',balconies:[1,2]});
reis(3957,11,4,9.27,[3],'#faf1dd','#423e34',[4,4],2,{floors:3,balconies:[1,2],rail:'stone'});
reis(1673,8,3,4.52,[],'#da9f90','#f5e2c6',[7,7],0,{floors:1,sash:'screen'});
reis(1674,4,0,6.59,[],'#fcf1da','#a14835',[2,2],1,{roof:'flat',rail:'slab',band:'a64c38',balconies:[0,1]});
reis(1675,5,0,6.1,[],'#fff5e3','#58352b',[1,1],0,{shutters:true,rail:'stone',balconies:[0]});
reis(3959,13,3,5.75,[0],'#f1e0cf','#70533f',[3,3],0,{sash:'screen',garage:true});

// Rua Miguel Bombarda. A single cadastral outline includes the small
// workshop, adjoining houses and the taller pale fronts further uphill.
export const bombarda='ovt_9c0730384b5f4949ace4772f3d1620d9';
streetRows[bombarda]={chunk:'c_-3_1',slot:18,height:7.65,
  plan:{...tiled,front:2,floors:2,paint:'#eec7ad',trim:'#584737',blind:[2,3,4,5,6],balconies:[]}};
streetRows.lid_131={chunk:'c_-2_1',slot:18,height:6.7,
  plan:{...tiled,front:2,floors:2,paint:'#deba9e',trim:'#713e31',bays:[4,4],door:0,blind:[0],balconies:[2,3],rail:'gallery'}};
streetRows.ovt_815594be46b64227bd8aa47ad9515822={chunk:'c_-2_1',slot:8,height:9.55,
  plan:{...tiled,front:2,floors:3,paint:'#ead7bf',trim:'#53473a',bays:[4,5],door:2,garage:true,balconies:[0,1,3],rail:'gallery'}};
streetRows.lid_155={chunk:'c_-3_0',slot:22,height:5.86,
  plan:{...tiled,front:9,floors:1,paint:'#c7b9a2',trim:'#594f41',roof:'flat',bays:[5,5],garage:true,door:2,blind:[1,13,14,16,23,24],balconies:[]}};

// Rua Maria e Oliveira. White houses set behind the low garden wall.
streetRows.lid_135={chunk:'c_-4_1',slot:5,height:5.27,
  plan:{front:1,floors:1,paint:'#fbefda',trim:'#5a433c',bays:[2,2],garage:true,door:0,roof:'flat',sash:'ribbon'}};
streetRows.lid_129={chunk:'c_-4_1',slot:3,height:6.02,
  plan:{front:0,floors:2,paint:'#eee1ce',trim:'#544d49',bays:[1,1],roof:'flat',sash:'ribbon'}};
streetRows.osm_way_1257896137={chunk:'c_-4_1',slot:1,height:6.57,
  plan:{front:2,floors:2,paint:'#fff9e9',trim:'#635348',bays:[3,3],roof:'flat',sash:'paired',rail:'gallery',balconies:[1,2]}};
