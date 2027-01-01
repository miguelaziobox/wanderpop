import parks from './alcobacaParks.json';
import {campusKey} from './campusKeys';

export const groups=[
  ['Património','Heritage'],['Vida local','Local life'],['Escolas','Schools'],['Sabores','Food & cafés'],['Supermercados','Supermarkets']
];
export type Place={key:string;name:string;x:number;y:number;group:number;pt:string;en:string;ids:string[];bearing:number};
const way=(n:number)=>'osm_way_'+n;
const site=(group:number,key:string,name:string,x:number,y:number,pt:string,en:string,ids:(number|string)[]=[],bearing=0):Place=>
  ({group,key,name,x,y,pt,en,ids:ids.map(i=>typeof i==='number'?way(i):i),bearing});

export const places=[
  site(0,'abbey','Mosteiro de Alcobaça',-108,-42,'Entra na história dos monges de Cister ou descobre os túmulos de Pedro e Inês.','Discover the Cistercian monks or follow the story of Pedro and Inês to their tombs.',[1120306742,1120306743,1120306744,1120306746,1120306747,1120306748,1120308229,1120421641,1120540577,'osm_relation_15257346'],85),
  site(0,'castle','Castelo de Alcobaça',-328,215,'Das ruínas no alto do monte vê-se o mosteiro. Ergue uma reconstituição aproximada e procura a torre dos Sete Sobrados, fora da muralha.','Look down from the ruins to the monastery. Raise an interpretation of the fortress and spot the detached western tower.',[],-32),
  site(0,'hall','Câmara Municipal de Alcobaça',182,421,'O Palacete Oriol Pena, construído em 1890, acolhe os Paços do Concelho. Encontra as três empenas voltadas para o jardim.','The Oriol Pena mansion, built in 1890, houses Alcobaça’s town hall. Look for three gables facing the garden.',[509658972],-14),
  site(0,'market','Mercado Municipal de Alcobaça',85,286,'Desde 1966, produtores locais encontram aqui os seus clientes. Procura o painel cerâmico de Luciano dos Santos.','Local producers have met their customers here since 1966. Look for the ceramic panel by Luciano dos Santos.',[276655844],105),
  site(0,'garden','Jardim do Amor',-38,250,'Junto aos rios Alcoa e Baça, pequenos cofres guardam promessas de amor. Procura o coração entre as árvores.','Beside the Alcoa and Baça rivers, tiny safes hold promises of love. Look for a heart among the trees.',[],18),
  site(0,'mercy','Igreja da Misericórdia',-145,191,'O portal de pedra abre para uma igreja dedicada a Nossa Senhora da Visitação. A Misericórdia de Alcobaça foi fundada em 1563.','The stone portal leads to a church dedicated to Our Lady of the Visitation. The local Misericórdia was founded in 1563.',['lid_109'],-62),
  site(0,'conceicao','Igreja de Nossa Senhora da Conceição',28,285,'Aqui ficava Santa Maria a Velha, antiga igreja paroquial de Alcobaça. Repara na pedra que emoldura a entrada.','Santa Maria a Velha, the old parish church, stood on this site. Look at the stonework around the door.',[497480587]),
  site(0,'chapel','Capela do Desterro',-5,-84,'No Jardim das Murtas, esta capela barroca guarda uma história em azulejos sobre a fuga para o Egito.','In the monastery’s myrtle garden, this Baroque chapel tells the story of the flight into Egypt in painted tiles.',[415374532],162),
  site(0,'rino','Palacete Rino',144,103,'Esta casa da família Rino foi construída entre 1891 e 1892. Procura a torre, as janelas redondas do telhado e o portão de ferro.','The Rino family home dates from 1891–92. Find its tower, round roof windows and iron gate.',[1120313963],-12),
  site(0,'arts','Armazém das Artes',-272,1,'Na Rua Engenheiro Duarte Pacheco, um antigo armazém de vinhos guarda hoje arte contemporânea. O escultor José Aurélio fundou aqui um espaço de exposições em 2007.','On Rua Engenheiro Duarte Pacheco, a former wine warehouse now houses contemporary art. Sculptor José Aurélio opened this exhibition space in 2007.',[280914516],-75),
  site(0,'wine','Museu do Vinho de Alcobaça',1129,-93,'Na antiga adega de António Raposo de Magalhães, segue o caminho das uvas desde a prensa até aos grandes tonéis de madeira. A coleção reúne cerca de dez mil peças.','At António Raposo de Magalhães’s former winery, follow the grapes from the press to the great wooden barrels. The collection holds about ten thousand objects.',[500523782,500523783,500523784,500523785,500523786,500523787,500523788,500523789],66),
  site(0,'hotel','Montebelo Mosteiro de Alcobaça Historic Hotel',76,-6,'Na Rua Silvério Raposo, o hotel ocupa as alas do Claustro do Rachadouro. A adaptação de Eduardo Souto de Moura preserva o pátio e as arcadas do Mosteiro.','On Rua Silvério Raposo, this hotel wraps around the Rachadouro cloister. Eduardo Souto de Moura’s conversion preserves the courtyard and arcades of the monastery.',[1120306745],-108),
  site(0,'cinema','Cine-Teatro de Alcobaça João D’Oliva Monteiro',269,206,'Na Rua Afonso de Albuquerque, o Cine-Teatro abriu em 1944. Por trás da fachada clara há lugar para cinema, teatro, dança e música.','On Rua Afonso de Albuquerque, this theatre opened in 1944. Behind its pale façade, film screenings share the stage with theatre, dance and music.',[276655840],52),
  site(0,'hospital','Hospital de Alcobaça Bernardino Lopes de Oliveira',527,225,'O hospital da Misericórdia foi construído em 1890. Procura as janelas de moldura branca e a entrada em arco no centro da fachada amarela.','The Misericórdia built the hospital in 1890. Look for white window frames and the arched entrance at the centre of the yellow façade.',[509684682],-23),
  site(0,'panorama','Panorama – Multiusos de Alcobaça',-53,1058,'O antigo MercoAlcobaça transformou-se num pavilhão para concertos, desporto e congressos. Procura as letras brancas na fachada cor de ferrugem.','The former MercoAlcobaça building became a venue for concerts, sports and conferences. Look for the white letters on the rust-coloured façade.',[280914529],-11),
  site(1,'health','Centro de Saúde de Alcobaça',511,276,'Na Rua do Hospital, o Centro de Saúde acolhe a Unidade de Saúde Familiar Pedro e Inês. A faixa azul ajuda a distingui-lo do hospital vizinho.','The health centre on Rua do Hospital houses the Pedro e Inês family health unit. Its blue band helps you tell it apart from the neighbouring hospital.',[278570740],158),
  site(1,'verde','Parque Verde de Alcobaça',648,-233,'Segue a Levada entre as árvores. O Parque Verde liga o percurso junto ao Mosteiro ao lado do Museu do Vinho e tem espaços para desporto e espetáculos ao ar livre.','Follow the Levada through the trees. The park connects the monastery walk towards the Wine Museum, with room for sports and outdoor performances.',[],20),
  site(1,'court','Tribunal de Alcobaça',337,415,'No tribunal ouvem-se as partes e analisam-se provas. Na Praça João de Deus Ramos, procura o lago e os repuxos no jardim.','The court hears both sides of a case and examines evidence. Look for the garden pond and fountains in Praça João de Deus Ramos.',['osm_relation_17309086'],66),
  site(1,'pool','Piscinas Municipais',266,614,'Por baixo da cobertura curva ficam as piscinas. Consegues encontrar o pavilhão ao lado?','The pools sit beneath a curved roof. Can you spot the sports hall next door?',['ovt_7d1335e6de304973968caeee972f1bbe']),
  site(1,'gym','Pavilhão Gimnodesportivo',242,665,'O grande salão coberto permite jogar mesmo quando chove. Segue o caminho até às piscinas.','The indoor hall keeps games going in wet weather. Follow the path to the pools.',[497484188]),
  site(1,'stadium','Estádio Municipal de Alcobaça',484,468,'Uma pista oval rodeia o relvado. Toca no campo para marcar um golo.','An oval track surrounds the pitch. Tap the field to score a goal.'),
  site(1,'tennis','Clube de Ténis de Alcobaça',100,381,'Entre o rio e os jardins, os campos alinham-se lado a lado. Toca num deles para jogar.','Between the river and the gardens the courts sit side by side. Tap a court to play.'),
  site(2,'frei','Escola Frei Estêvão Martins',132,616,'Segue os blocos de salas de aula até ao campo de jogos perto das piscinas.','Follow the classroom wings to the playing field near the pools.'),
  site(2,'pedro','Escola D. Pedro I',726,338,'Os edifícios da escola rodeiam espaços de recreio. Encontra os dois campos de jogos.','The school buildings frame outdoor play spaces. Find the two sports courts.',[495217726]),
  site(2,'centro','Centro Escolar de Alcobaça',528,-22,'Procura as faixas amarelas nas fachadas e a cobertura do pavilhão.','Look for yellow bands across the façades and the roof of the sports hall.',[863806860]),
  site(2,'ines','Escola Secundária D. Inês de Castro',550,-807,'A escola partilha o nome de Inês. Consegues encontrar a escola que tem o nome de Pedro?','This school bears the name of Inês. Can you find the school named after Pedro?', [863806844]),
  site(2,'agro','Escola Profissional de Cister',645,-732,'A agricultura faz parte da aprendizagem nesta escola. Procura os edifícios baixos da quinta.','Agriculture is part of the curriculum here. Look for the low farm buildings.'),
  site(2,'adaes','Escola Adães Bermudes',447,302,'Descobre a antiga escola e compara as janelas com as dos edifícios escolares modernos.','Compare the windows of this historic school with those of the modern campuses.',[278570746]),
  site(2,'joao','Jardim-Escola João de Deus',-376,158,'Procura a escola na encosta do castelo.','Find the school on the castle hillside.',[1120311665]),
  site(2,'infancia','Jardim de infância',185,501,'Repara nas pequenas salas entre o jardim e o complexo escolar.','Look at the small classrooms between the garden and the school complex.'),
  site(2,'special','Espaço escolar',-432,236,'Deste lado da colina, procura a muralha do castelo.','From this side of the hill, look for the castle wall.'),
  site(3,'alcoa','Pastelaria Alcoa',-193,21,'Junto à praça do mosteiro, uma paragem para descobrir a doçaria conventual de Alcobaça.','A stop by the monastery square to discover the convent sweets of Alcobaça.',[603306242],-90),
  site(3,'padeiro','António Padeiro',-226,86,'Restaurante nas ruas do centro histórico. Segue a rua até à praça do mosteiro.','A restaurant in the old town. Trace the street back to the monastery square.',['lid_144']),
  site(3,'casa','A Casa',-175,42,'Das mesas da praça vê-se a fachada do mosteiro. Procura os guarda-sóis junto às árvores.','From the square you can see the monastery façade. Find the parasols by the trees.',[603306245]),
  site(3,'artur','Esplanada do Artur',170,387,'Um café no jardim da Câmara. Toca na esplanada para servir dois cafés.','A café in the town hall garden. Tap the terrace to serve two coffees.'),
  site(4,'inter','Intermarché',852,485,'A faixa vermelha destaca a entrada virada para o parque de estacionamento.','Look for the red entrance facing the car park.',[278657694],100),
  site(4,'lidl','Lidl',1015,-121,'Supermercado da Rua de Leiria. A entrada envidraçada fica voltada para o estacionamento.','The supermarket on Rua de Leiria has a glazed entrance facing the car park.',[281953888],-156),
  site(4,'pingo','Pingo Doce',862,-230,'Procura a faixa verde junto à entrada e a zona de cargas na lateral.','Look for the green entrance band and the loading area on the side.',[495712625],-45),
  site(4,'modelo','Continente Modelo',88,1095,'O grande edifício comercial a norte distingue-se pelo letreiro vermelho e azul.','The large store to the north stands out for its red and blue signs.',[980225944],170),
  site(4,'aldi','ALDI',723,-384,'A fachada cinzenta e as portas de vidro abrem para o parque de estacionamento.','A grey façade and glazed doors face the car park.',[1096667576],-130),
  site(4,'spar','SPAR',343,328,'Esta loja de bairro ocupa o rés do chão de um edifício com varandas.','This neighbourhood shop sits beneath a row of apartment balconies.',[863755859],160),
  site(4,'auchan','Centro Comercial Gafa',249,284,'Procura a faixa escura por cima das montras e conta as varandas brancas e pretas. O My Auchan e O Forno ficam neste quarteirão.','Look for the dark band above the shops and count the black and white balconies. My Auchan and O Forno are on this block.',[278570748],160),
  site(4,'despensa','Despensa',-24,78,'Uma mercearia no centro da cidade, a poucos passos do mosteiro.','A town-centre grocery a short walk from the monastery.',[1120540617],95)
];
// Detached school buildings share the parent campus description.
for(const [key,ids] of Object.entries({centro:['lid_165'],pedro:[way(863622277)],frei:[way(863755884)],pool:['lid_27','lid_30','lid_33','lid_38','ovt_e234a28484994c6c85f4dd62b4746d49']})){
  places.find(p=>p.key===key)!.ids.push(...ids);
}
const garden=[[-40,223],[-33,226],[-30,220],[-16,226],[-18,232],[-13,234],[-24,270],[-48,301],[-52,301],[-54,297],[-52,285],[-60,275],[-41,223]];
export function openSpace(p:{x:number;y:number}){
  if(gardenHit(p))return 'garden';
  if(gardenHit(p,parks.park))return 'verde';
}
export function gardenHit({x,y}:{x:number;y:number},outline=garden){
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [a,b]=outline[i],[c,d]=outline[j];
    if((b>y)!==(d>y)&&x<a+(y-b)*(c-a)/(d-b))inside=!inside;
  }
  return inside;
}
const byId=new Map(places.flatMap(p=>p.ids.map(id=>[id,p] as const)));
const byKey=new Map(places.map(p=>[p.key,p]));
export const placeByKey=(key:string)=>byKey.get(key);
export const placeForBuilding=(id:string)=>byId.get(id)??byKey.get(campusKey(id)??'');
