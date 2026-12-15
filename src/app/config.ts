import { ptPT, type LocaleStrings } from '@/locales/pt-PT';
import { en } from '@/locales/en';

export type SupportedLocale = 'pt-PT' | 'en';

export interface CityCatalogEntry {
  id: string;
  label: string;
  manifestUrl: string;
}

export const CITY_CATALOG: CityCatalogEntry[] = [
  {
    id: 'alcobaca',
    label: 'Alcobaça',
    manifestUrl: '/city-data/alcobaca/manifest.json',
  },
  {
    id: 'obidos',
    label: 'Óbidos (Teste Multi-Cidade)',
    manifestUrl: '/city-data/obidos/manifest.json',
  },
];

export interface RuntimeConfig {
  cityId: string;
  manifestUrl: string;
  locale: SupportedLocale;
  debugMode: boolean;
  continuousBenchmark: boolean;
  vectorTileUrl: string;
  prefersReducedMotion: boolean;
  /** 'houses' (default: Houdini house library on real footprints), 'simple' (exact blocks) or 'styled' via ?buildings= */
  buildingMode: 'houses' | 'simple' | 'styled';
}

export function getLocaleStrings(locale: SupportedLocale): LocaleStrings {
  return locale === 'en' ? en : ptPT;
}

export function resolveRuntimeConfig(): RuntimeConfig {
  const params = new URLSearchParams(window.location.search);
  const envDefaultCity = import.meta.env.VITE_DEFAULT_CITY || 'alcobaca';
  const requestedCity = params.get('city') || envDefaultCity;
  const matched =
    CITY_CATALOG.find((c) => c.id === requestedCity) ?? CITY_CATALOG[0];

  const langParam = params.get('lang');
  const locale: SupportedLocale = langParam === 'en' ? 'en' : 'pt-PT';

  const debugParam = params.get('debug');
  const debugMode =
    debugParam === 'true' ||
    debugParam === '1' ||
    import.meta.env.VITE_DEBUG_MODE === 'true';

  const benchParam = params.get('bench');
  const continuousBenchmark = benchParam === 'true' || benchParam === '1';

  const vectorTileUrl =
    import.meta.env.VITE_VECTOR_TILE_URL ||
    'https://tiles.openfreemap.org/planet';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const bm = params.get('buildings');
  const buildingMode: RuntimeConfig['buildingMode'] = bm === 'styled' ? 'styled' : bm === 'simple' ? 'simple' : 'houses';

  return {
    buildingMode,
    cityId: matched.id,
    manifestUrl: matched.manifestUrl,
    locale,
    debugMode,
    continuousBenchmark,
    vectorTileUrl,
    prefersReducedMotion,
  };
}
