# Mosteiro de Alcobaça · visita de papel

Na praça, selecionar a fachada e **Entrar no Mosteiro** ou aproximar o viajante a pé da porta. Também há entrada em Mochila → Vistas → Locais → Mosteiro. As cartas de Pedro e Inês e da Fundação mantêm os seus próprios percursos e selos.

**Fachada poente.** A vista 39, **Portal do Mosteiro**, enquadra as duas torres a partir da praça. A vista 4 mostra também a cobertura e os claustros. A implantação da igreja segue a geometria cartográfica de Alcobaça (OSM 1120306742). A posição do portal parte dos dois segmentos poentes. A altura das torres, os relevos e a profundidade das arquivoltas são estimativas visuais. Os oito níveis da escadaria acompanham o percurso a pé da aplicação.

O desenho da rosácea e a distribuição das esculturas seguem a [vista frontal de outubro de 2021](https://commons.wikimedia.org/wiki/File:Alcoba%C3%A7a_October_2021-1.jpg). Para as cúpulas, os sinos, as alas e os remates do adro foram consultadas a [fotografia do Mosteiro](https://api.mosteiroalcobaca.pt/uploads/Missao_22de37cec4.png) e [outra vista do portal](https://commons.wikimedia.org/wiki/File:Mosteiro_de_Alcobaca_94b.jpg). As imagens não são distribuídas com a aplicação.

Para reconstruir apenas a fachada, executar `python assets/blender/west_front.py` na raiz. O ficheiro `src/world/abbey.json` contém as faces e os índices de cor usados em `PaperFootprint.ts`. Com `blender -b --factory-startup -P assets/blender/west_front.py` também se obtém a coleção em `output/WestFront.blend`. As alas estão em `Frontage.ts`. A escadaria em `CardModel.ts` usa o mesmo perfil que os peões em `AbbeyEntrance.ts`.

**Fachada norte.** A vista 42 mostra a Praça D. Afonso Henriques. Os quatro corpos de `AbbeyNorth.ts` seguem as plantas e alturas do mapa. A interpretação dos três níveis e da porta da cave do Palácio Abacial segue o [estudo do palácio](https://pt.scribd.com/document/914557098/Diss-Mestrado-AlexBernardoPalacioabade). A [documentação do ICOMOS](https://www.icomos.pt/images/pdfs/2021/210215_obras_na_escadaria_do_mosteiro-de-Alcobaca_parecer_icomospt.pdf) mostra os cinco arcos da portaria a poente. As três fotografias fornecidas orientam, da esquerda para a direita, o portal com varandas e frontão, a parede branca com quatro janelas gradeadas e fonte, o corpo de pedra com seis vãos inferiores, dois superiores e óculo, e o palácio. As proporções, o relevo da cantaria e a implantação dos degraus e da esplanada em `PublicRealm.ts` são estimativas visuais. O ressalto do portal foi reduzido para manter a rua livre.

**Mochila do viajante.** O mapa abre com a mochila expandida. Em telemóveis e tablets, os atalhos ficam em baixo na vertical e à direita na horizontal. Tocar na mochila para recolher ou reabrir os atalhos. Na cidade, escolher A pé, Conduzir, Voar, Vistas, Passaporte ou Mais. Em Mais ficam o passeio automático, o tempo, o som, as opções de vista e as definições. Dentro do Mosteiro, os seis atalhos passam a ser História, Visita guiada, Detalhes, Planta, Passaporte e Som. Os botões de movimento, a porta para a praça e a troca de câmara ficam disponíveis durante a exploração. A bússola abre os eixos de rotação e o zoom. Tocar fora do menu ou usar Esc para o recolher.

**Mapa.** Durante a exploração, tocar em Mapa junto de Praça, no canto superior esquerdo, ou premir M. Escolher uma das dez zonas numeradas ou o nome na lista. O verde indica onde estamos e o ocre assinala as ligações diretas. A cruz abre a vista da cabeceira. As três lupas levam diretamente a Inês, Pedro e São Bernardo. Fechar um destes detalhes deixa o viajante no transepto.

**Exploração.** Usar setas ou WASD, arrastar para olhar, pinça ou roda para aproximar, C para mudar de vista, H para a história e Esc para voltar. No ecrã há comandos equivalentes, incluindo os eixos. Aproximar-se de uma passagem ou tocar na seta numerada. As estrelas e a lupa dão acesso a quatro descobertas no transepto e a três em cada outra zona. O guia caminha até à paragem e avança após a história. Para interromper, usar o comando de paragem, caminhar ou fechar a história. Retomar pelo botão do guia na sala pretendida.

**Chegada às salas.** Ao passar de uma sala para outra, o viajante entra pela porta correspondente e a câmara acompanha os seus passos. A planta usa um enquadramento próprio junto dos túmulos e no jardim de D. Dinis. O guia espera pelo fim da entrada. Caminhar, ajustar a vista ou abrir uma história ou um detalhe permite interrompê-la. A opção de reduzir movimento do sistema desativa esta transição.

## Planta e circulação

![Planta esquemática do jogo](ABBEY_PLAN.svg)

O guia conserva a ordem das dez histórias. Para chegar à paragem seguinte, procura o caminho pelas portas existentes. Pode voltar a passar por uma sala sem repetir a história. Por exemplo, ao sair da Sala do Capítulo para a Sala dos Monges, regressa à galeria oriental do claustro.

- A praça dá acesso à nave. Da nave pode seguir-se para o transepto, a Sala dos Reis ou a galeria do claustro junto à igreja.
- A Sala dos Reis liga a igreja ao claustro. A ala nascente do claustro dá acesso ao Capítulo, à escada do Dormitório e à Sala dos Monges. A ala norte dá acesso ao Refeitório, em frente ao lavabo, e à Cozinha.
- A Cozinha liga também à Sala dos Monges. O Dormitório ocupa o piso superior e tem ligações inspiradas na antiga escada para o transepto e na escada em caracol da Cozinha. O jogo comprime estas duas escadas em transições de sala.
- A passagem da Sala dos Monges ao Claustro do Cardeal é uma **extensão virtual** pela ala nascente. A ligação não foi confirmada como porta direta de visita. A levada e o passadiço servem de referências deste claustro.

## Referências e decisões de reconstrução

- [Planta numerada da Universidade NOVA de Lisboa, p. 121 do PDF](https://run.unl.pt/server/api/core/bitstreams/c72bda62-6957-4ce8-afb8-1e28bc221df1/content#page=121) e [planta do piso térreo e jardim, Biblioteca do Património Cultural](https://biblioteca.patrimoniocultural.gov.pt/Catalogo/winlibimg.aspx?doc=32867&img=8087#page=37). A numeração do jogo é própria.
- [Comensalidade e Cozinha no Mundo dos Mosteiros e Conventos, pp. 72–74](https://run.unl.pt/server/api/core/bitstreams/c9bfaad7-a2b5-4022-af60-c066e1e180eb/content#page=73) documenta as oito colunas de ferro, a mesa, o tanque, as lareiras, a escada e a ligação aos Monges. A cozinha foi alargada no modelo para facilitar a circulação e o tanque está representado quase ao nível do piso.
- Referências visuais da [nave](https://commons.wikimedia.org/wiki/File:Nave_Igreja_abacial_Mosteiro_de_Alcoba%C3%A7a_06.jpg), do [sobreclaustro](https://artsandculture.google.com/asset/claustro-de-d-dinis-ou-do-sil%C3%AAncio-galeria-superior/MwFmTX3cPOdEMw?hl=pt-pt), do [Capítulo](https://commons.wikimedia.org/wiki/Category:Sala_do_Cap%C3%ADtulo,_Mosteiro_de_Alcoba%C3%A7a) e do [Dormitório](https://commons.wikimedia.org/wiki/File:Mosteiro_de_Alcobaca_27a.jpg). Os volumes foram redesenhados com geometria própria.

- O [inventário patrimonial e a sua documentação fotográfica](https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70185) permitem identificar os ambientes, a escadaria do púlpito, o lavabo, a chaminé, o tanque e a levada.
- [Turismo de Portugal](https://www.visitportugal.com/pt-pt/content/mosteiro-de-alcobaca) e [Património Cultural](https://www.patrimoniocultural.gov.pt/pat_mun/mosteiro-de-alcobaca/) contextualizam a fundação, a igreja, os túmulos e o conjunto cisterciense.
- Para a organização das alas e a cultura escrita, consultar o [estudo da Universidade Nova de Lisboa, incluindo a planta de Korrodi, fig. 6](https://research.unl.pt/ws/portalfiles/portal/47549018/Alcobaca_FCSH_DIGITAL_Final.pdf#page=83). A oficina de escrita é uma hipótese de encenação. A localização exata do scriptorium não está estabelecida aqui.

O esquema orienta a exploração virtual. Não serve de guia de circulação física. O dormitório aparece desdobrado na planta para mostrar os dois pisos. Os compartimentos usam coordenadas locais e a escada jogável vence três unidades. A igreja é contínua e mantém duas paragens narrativas. A nave e o transepto partilham a mesma cabeceira. O número de tramos, os corredores, os vãos e as distâncias são aproximações.

### Igreja em cruz latina

- A [planta de João Pedro Xavier, figura 1](https://link.springer.com/content/pdf/10.1007/s00004-002-0027-z.pdf#page=1) identifica o cruzeiro, a capela-mor, o deambulatório e os dois túmulos. Na [descrição da igreja pelo Mosteiro](https://artsandculture.google.com/asset/igreja-nave-central/xgG_ucDqcAm-QA?hl=pt-PT) encontram-se as três naves e as nove capelas radiantes. De frente para o altar, o norte fica à esquerda.
- As [dimensões gerais publicadas](https://www.montejunto.net/mosteiro-de-alcobaca2) orientaram o comprimento de 106 unidades, a largura de 22, o transepto de 52 e a altura de 20. A divisão longitudinal em 78 e 28, os raios das arcadas, o perfil das capelas e a colocação dos objetos são estimativas de jogo.
- O modelo distingue os seis suportes híbridos, os anjos e o Calvário da [arca de Inês](https://artsandculture.google.com/asset/%E2%80%8F%E2%80%8F%E2%80%8E/JQHZYv6UABP_XA?hl=pt-pt) dos seis leões e das duas faixas concêntricas na cabeceira da [arca de Pedro](https://artsandculture.google.com/asset/%E2%80%8F%E2%80%8F%E2%80%8E/3AF32ciUntLQVw?hl=pt-pt). Os baixos-relevos estão abreviados.
- A [ficha do retábulo do Trânsito de São Bernardo](https://baroqueart.museumwnf.org/database_item.php?id=object%3BBAR%3Bpt%3BMus11_A%3B18%3Bpt) orienta a figura deitada, monges, Virgem e anjos. O [estudo de Virgínia Fróis](https://revistas.udelar.edu.uy/OJS/index.php/msiacot/en/article/download/2300/2024/6398#page=2) situa o conjunto no braço sul. As figuras, as cores e a escala foram adaptadas ao cartão.

| Zona | Volume de jogo em metros estimados, largura × comprimento × cota superior | Elementos de identificação |
|---|---|---|
| Nave | 22 × 78 × 20 | Treze tramos, bancos apenas na nave central, rosácea sobre a entrada |
| Transepto e cabeceira | 52 × 28 × 20 | Inês a norte, Pedro e São Bernardo a sul, capela-mor e deambulatório com nove capelas |
| Reis | 14 × 20 × 8 | Abóbada de berço, reis em suportes elevados, conjunto central e painéis de azulejo |
| D. Dinis | 44 × 44 × 12 | Dupla galeria, arcos triplos, óculos, canteiros e pavilhão do lavabo |
| Capítulo | 18 × 18 × 8 | Planta quadrada, portal escalonado, esculturas laterais e estante de leitura central |
| Monges | 20 × 28 × 7 | Abóbadas baixas, suportes robustos e zona de escrita interpretativa |
| Dormitório | 20 × 60 × 11 | Salão superior, tijoleira, duas fiadas de colunas e escada com patamar de pedra |
| Refeitório | 22 × 30 × 12 | Três naves e púlpito elevado junto à parede ocidental |
| Cozinha | 10 × 30 × 17 | Grande chaminé de azulejo branco, apoios de ferro, pias e tanque |
| Cardeal | 32 × 46 × 14 | Arcaria de volta perfeita, janelas, canal e ponte |

Todas as cotas são escolhas artísticas para a jogabilidade, sem levantamento métrico. As posições da rosácea e do altar, padrões dos vitrais, proporções, mobiliário e decoração foram adaptados. Os episódios marcados como recriação combinam práticas históricas com personagens imaginadas. O rei animado, a gota e a roda em funcionamento são recursos narrativos. O trabalho dos copistas, a construção medieval e a cozinha setecentista pertencem a momentos distintos.

## Acabamento de cartão

A [fotografia da igreja publicada pelo Mosteiro](https://mosteiroalcobaca.gov.pt/images/igreja.png) orienta o ritmo dos pilares, os bancos simples e a luz na cabeceira. A [galeria fotográfica de Alcobaça](https://jalladeauj.fr/portugalrouteromane2/styled-2/) ajuda a comparar os vãos, a rosácea e as arcadas. Mantivemos o calcário claro e a sobriedade da nave. As fileiras de recortes, o número de pétalas da rosácea, os perfis dourados, as pequenas esculturas e a inicial iluminada são interpretações gráficas.

- `cardStock.ts` aplica as fibras e pigmentos do exterior com a textura partilhada da cidade. O grão acompanha cada peça. A luz das janelas depende da posição na sala e da hora de jogo. Cada sala cria um pequeno mapa de sombras a partir das bases dos obstáculos e liberta-o ao sair da memória. A iluminação é estilizada.
- `mouldings.ts` constrói ogivas contínuas, nervuras, bases e capitéis com diferentes tons entre as camadas. As folhas têm uma dobra central e as peças recortadas têm bordos biselados. O ecrã tátil mantém os perfis e reduz as subdivisões das curvas.
- `paper.ts` agrupa as peças fixas repetidas. Preservar os grupos móveis dos objetos descobertos para que as páginas, tampas e figuras continuem a animar. A textura exterior pertence à cidade e deve sobreviver à saída do Mosteiro.

## Cartão kraft e entrada nas salas

Os dez estudos visuais da opção 3 orientaram a paleta, as camadas de cartão, os cantos das lajes e a madeira clara. A aplicação constrói estas peças em 3D. Os desenhos a azul de cobalto de `azulejo.ts`, as iluminuras, as camas, a loiça e o lume de papel são interpretações para a visita virtual. As imagens de referência ficam fora do pacote da aplicação.

- `mouldings.ts` usa a distância percorrida ao longo do arco para orientar as ondas do cartão. `cardStock.ts` suaviza a textura à distância e desenha a junta em espiral das colunas.
- `furnishings.ts` agrupa cada móvel com o que leva em cima. Registar o obstáculo para os móveis que ocupam a passagem. A altura do tabuleiro da ponte do Cardeal e a dos passos partilham `bridgeHeight` em `layout.ts`.
- `RoomReveal` em `reveal.ts` ordena as peças pela distância ao ponto de entrada. Cada grupo desdobra-se durante 0,78 s e o último assenta até aos 2,53 s. Marcar os grupos antes de `Paper.batch` e manter os eixos de interação sob o nó de cada descoberta. Os vãos, o pavimento e as colisões mantêm-se estáveis.
- A planta, o guia e as portas chamam `Interior.enter`, mesmo ao voltar a uma sala em memória. Andar ou rodar a vista deixa a animação terminar. Abrir um detalhe ou uma história repõe logo a posição final. Com redução de movimento, a sala aparece montada desde o primeiro fotograma.

## Manutenção

- `src/components/TravelBag.tsx` e `travelBag.css` são partilhados pela cidade e pelo Mosteiro. A ordem dos 16 ícones em `public/travel-kit.png` segue as linhas da grelha 4 × 4. Preservar os dois estados da mochila e a posição da aba ao trocar as ilustrações. O leque recolhido usa `inert` e as transições respeitam a preferência do sistema por movimento reduzido.

- Na nave, `roomDepth` fixa o transepto em Z = −30 e a entrada em Z = 48. Os três tramos adicionais de seis unidades ficam atrás dos bancos. Usar estes limites também nos vãos, na iluminação e nas colisões. No Dormitório, `dormStairs` define o perfil da escada e a ligação ao piso superior.

- Em `src/abbey`, `layout.ts` contém a ordem estável dos identificadores, os limites, o piso, a procura de caminhos e a gravação. `masonry.ts` constrói os vãos, pisos, pilares, galerias e abóbadas. `architecture.ts` fornece a geometria, colisores, elenco e focos de cada ambiente. `paper.ts` partilha malhas, materiais, instâncias e articulações.
- `Visit.tsx` carrega por pedido. `interior.ts` alterna a cena no renderizador da cidade, antecipa as salas vizinhas e liberta os recursos ao sair. `sound.ts` sintetiza efeitos e motivos sonoros. Os cânticos são sugeridos instrumentalmente.
- `stories.json` e `details.json` seguem a ordem PT-PT e EN. Cada história tem seis planos de 12 segundos, 72 segundos por sala e 12 minutos no total. Rever a duração da voz ao alterar uma fala e regenerar o respetivo MP3 Piper em `public/stories/abbey/{sala}-{pt|en}-{plano}.mp3`, com índices a partir de zero. Há uma pausa de observação entre o fim da voz e a mudança de plano.
- `church.ts` constrói a cabeceira e o retábulo. `churchSpan` alinha Z = −30 da nave com Z = 14 do transepto. A passagem a pé conserva a orientação, os comandos premidos e a vista das duas zonas. A câmara e o viajante partilham a verificação de obstáculos junto à transição.
- `Collection.tsx` lê `wanderpop:alcobaca:abbey:v1`. O progresso inclui última sala, visitas, histórias e 31 descobertas. `discoveryId` conserva os índices 0 a 29 das descobertas anteriores e reserva 30 para São Bernardo. Retomar volta à sala, sem conservar o segundo exato. O passaporte exterior v2 permanece independente.
- Testar com `npm.cmd test` e `npm.cmd run build`. Conferir a entrada a pé e pela fachada, toque, rotação e pinça, alternância de idioma antes de entrar, pausa, saída, reentrada e continuidade do exterior. Em dispositivos físicos medir cadência e memória em ciclos de entrada e saída, com metas de 30 FPS em tablet e 60 FPS em computador.
