type Style='frei'|'pedro'|'centro'|'ines'|'agro'|'infancia'|'special'|'wing';
const schools:Record<string,Style>={
  ovt_61caf5d9301f41e095d68276d9d3b11e:'centro',lid_165:'wing',
  lid_205:'ines',ovt_7e5bce2ab0364803bf7badc6129df59c:'ines',
  ovt_3f78bf47ec49407dafa1756bf4330224:'ines',ovt_30a14cec98dc40edb26a7d1340e87582:'ines',
  osm_way_863806843:'ines',osm_way_863755884:'wing',osm_way_863622277:'wing',
  ovt_1c184801fe8d4e4aa5c3c0d3fde75eb0:'special',
  lid_27:'wing',lid_30:'wing',lid_33:'wing',ovt_e234a28484994c6c85f4dd62b4746d49:'wing',
  lid_38:'wing',ovt_e237be0d044c45858b9e56601fe08084:'agro',
  ovt_db8b0830f9654904b26fd4bb731acc38:'agro',ovt_3db2def2272e4857833b350c1dd37c28:'agro',
  ovt_6f47666c2f174f9aa2367baaf4ef4fd0:'agro',ovt_d4aed8649e764b88b1aa3d4236b0d59e:'agro',
  ovt_d5f2bfd67547470197df6c7b2b66c8cd:'agro',ovt_ae3a7a468c284c469bfbb4467599481a:'agro',
};
for(let i=0;i<6;i++)schools['osm_way_'+(497484181+i)]='frei';
for(let i=0;i<5;i++)schools['osm_way_'+(495217721+i)]='pedro';
for(const id of [1119643110,1119643111,1119643112,1120311665])schools['osm_way_'+id]='infancia';
for(const id of [863806845,863806846,863806847,863806848])schools['osm_way_'+id]='agro';
export const campusKey=(id:string)=>schools[id];
