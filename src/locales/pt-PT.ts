export interface LocaleStrings {
  appTitle: string;
  tagline: string;
  exploreCity: (cityName: string) => string;
  returnRegional: string;
  startWalk: string;
  playWalk: string;
  pauseWalk: string;
  replayWalk: string;
  recenter: string;
  zoomIn: string;
  zoomOut: string;
  close: string;
  about: string;
  aboutTitle: string;
  aboutDisclaimer: string;
  sourcesHeading: string;
  controlsHintDesktop: string;
  controlsHintMobile: string;
  loadingCity: string;
  loadingChunk: string;
  reducedMotionActive: string;
  webglFallbackTitle: string;
  webglFallbackBody: string;
  citySwitcherLabel: string;
  languageToggleLabel: string;
  landmarkMarkerAria: (name: string) => string;
  walkModeGuided: string;
  walkModeFree: string;
  walkHintClickStreet: string;
  replayUnfold: string;
  navigationRegion: string;
  mapViewportLabel: string;
  regionalTravelerAria: string;
  speedNatural: (mps: string) => string;
  speedFast: (mps: string) => string;
  statsBuildings: (n: number) => string;
  statsWalkSegments: (n: number) => string;
  journeyStates: Record<string, string>;
}

export const ptPT: LocaleStrings = {
  appTitle: 'WanderPop',
  tagline: 'Explore uma cidade em papel e madeira que se desdobra à sua volta.',
  exploreCity: (cityName) => `Explorar ${cityName}`,
  returnRegional: 'Mapa regional',
  startWalk: 'Iniciar passeio',
  playWalk: 'Continuar passeio',
  pauseWalk: 'Pausar passeio',
  replayWalk: 'Repetir passeio',
  recenter: 'Centrar no viajante',
  zoomIn: 'Aproximar',
  zoomOut: 'Afastar',
  close: 'Fechar',
  about: 'Sobre & Créditos',
  aboutTitle: 'WanderPop — Dados e Proveniência',
  aboutDisclaimer:
    'Interpretação 3D estilizada baseada em dados geográficos reais; alguns detalhes de fachadas e coberturas são aproximados.',
  sourcesHeading: 'Fontes Geográficas e Licenças',
  controlsHintDesktop: 'Arraste para mover · Roda para zoom · Clique numa rua para caminhar',
  controlsHintMobile: 'Deslize para explorar · Pince para zoom · Toque numa rua para caminhar',
  loadingCity: 'A preparar o mapa em papel…',
  loadingChunk: 'A desdobrar quarteirão…',
  reducedMotionActive: 'Movimento reduzido ativo',
  webglFallbackTitle: 'Modo simplificado (sem WebGL)',
  webglFallbackBody:
    'O seu navegador não suporta ou perdeu o contexto WebGL necessário para a miniatura 3D. Pode consultar os pontos de interesse abaixo.',
  citySwitcherLabel: 'Cidade',
  languageToggleLabel: 'Idioma',
  landmarkMarkerAria: (name) => `Abrir informação sobre ${name}`,
  walkModeGuided: 'Percurso guiado',
  walkModeFree: 'Exploração livre',
  walkHintClickStreet: 'Clique numa rua para caminhar até lá',
  replayUnfold: 'Repetir desdobramento',
  navigationRegion: 'Navegação',
  mapViewportLabel: 'Mapa interativo WanderPop',
  regionalTravelerAria: 'Viajante — clique para entrar na cidade',
  speedNatural: (mps) => `Ritmo natural (${mps} m/s)`,
  speedFast: (mps) => `Exploração acelerada (${mps} m/s)`,
  statsBuildings: (n) => `${n} edifícios OSM`,
  statsWalkSegments: (n) => `${n} segmentos pedonais`,
  journeyStates: {
    REGIONAL_EXPLORE: 'Vista regional',
    REGIONAL_APPROACH: 'A aproximar…',
    CITY_TRANSITION: 'A entrar na cidade…',
    CITY_WALK: 'A passear',
    LANDMARK_FOCUS: 'Monumento',
    PAUSED: 'Em pausa',
    LOADING_CHUNK: 'A carregar…',
    ERROR_FALLBACK: 'Modo de segurança',
  },
};
