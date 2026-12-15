import React, { useEffect } from 'react';
import { CITY_CATALOG, getLocaleStrings } from '@/app/config';
import { useShallow } from 'zustand/react/shallow';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';

interface AboutModalProps {
  onSelectCity: (cityId: string) => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ onSelectCity }) => {
  const { aboutOpen, setAboutOpen, locale, manifest, cityId } = useWanderPopStore(
    useShallow((s) => ({
      aboutOpen: s.aboutOpen,
      setAboutOpen: s.setAboutOpen,
      locale: s.locale,
      manifest: s.manifest,
      cityId: s.cityId,
    }))
  );
  const t = getLocaleStrings(locale);

  useEffect(() => {
    if (!aboutOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [aboutOpen, setAboutOpen]);

  if (!aboutOpen) return null;

  return (
    <div
      className="wp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wp-about-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAboutOpen(false);
      }}
    >
      <div className="wp-modal-paper">
        <button
          type="button"
          className="wp-monument-close"
          onClick={() => setAboutOpen(false)}
          aria-label={t.close}
        >
          ×
        </button>

        <h2 id="wp-about-heading" className="wp-modal-title">
          {t.aboutTitle}
        </h2>
        <p className="wp-modal-lead">{t.aboutDisclaimer}</p>

        {manifest?.stats && (
          <div className="wp-stats-strip">
            <span>{manifest.cityName}</span>
            <span>·</span>
            <span>{t.statsBuildings(manifest.stats.buildingCount)}</span>
            <span>·</span>
            <span>{t.statsWalkSegments(manifest.stats.walkEdgeCount)}</span>
            <span>·</span>
            <span>{manifest.geographyVersion}</span>
          </div>
        )}

        <h3 className="wp-modal-sub">{t.citySwitcherLabel}</h3>
        <div className="wp-city-switcher">
          {CITY_CATALOG.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`wp-btn ${entry.id === cityId ? 'wp-btn-primary' : 'wp-btn-paper'}`}
              onClick={() => {
                onSelectCity(entry.id);
                setAboutOpen(false);
              }}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <h3 className="wp-modal-sub">{t.sourcesHeading}</h3>
        <ul className="wp-credits-list">
          {cityId==='alcobaca'&&<li>
            <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">Mapzen Terrain Tiles</a>
            {' · '}<a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a>
          </li>}
          {(manifest?.sourceCredits ?? []).map((src) => (
            <li key={src.name}>
              <a href={src.url} target="_blank" rel="noopener noreferrer">
                {src.name}
              </a>{' '}
              <span className="wp-credit-lic">({src.license})</span>
              {src.notes && <div className="wp-credit-note">{src.notes}</div>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
