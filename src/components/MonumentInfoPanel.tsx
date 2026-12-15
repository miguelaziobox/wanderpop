import React, { useEffect, useRef } from 'react';
import { getLocaleStrings } from '@/app/config';
import { useWanderPopStore } from '@/camera/JourneyStateMachine';
import type { LandmarkRecord } from '@/schemas/citySchema';

interface MonumentInfoPanelProps {
  landmark: LandmarkRecord | null;
  onClose: () => void;
}

/**
 * Compact paper-styled monument panel matching reference_images/06_monastery_info_panel.png.
 * Opens ONLY on explicit click/tap/keyboard activation, anchored to the right/lower-right
 * clear visual space so it NEVER obscures the Mosteiro facade.
 */
export const MonumentInfoPanel: React.FC<MonumentInfoPanelProps> = ({
  landmark,
  onClose,
}) => {
  const locale = useWanderPopStore((s) => s.locale);
  const t = getLocaleStrings(locale);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!landmark) return;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [landmark, onClose]);

  if (!landmark) return null;

  const copy = landmark.info[locale];
  const isBlockout =
    landmark.assetStatus === 'STYLIZED_BLOCKOUT' ||
    landmark.assetStatus === 'VERIFY_LOCATION_AND_MODEL';

  return (
    <aside
      className="wp-monument-card"
      role="dialog"
      aria-modal="false"
      aria-labelledby="wp-monument-title"
      data-testid="monument-info-panel"
    >
      <div className="wp-monument-corner wp-monument-corner-tl" aria-hidden="true" />
      <div className="wp-monument-corner wp-monument-corner-tr" aria-hidden="true" />

      <button
        ref={closeRef}
        type="button"
        className="wp-monument-close"
        onClick={onClose}
        aria-label={t.close}
        data-testid="monument-close-btn"
      >
        ×
      </button>

      <h2 id="wp-monument-title" className="wp-monument-title">
        {copy.title}
      </h2>
      <p className="wp-monument-desc">{copy.description}</p>

      {isBlockout && (
        <span className="wp-blockout-tag">
          {locale === 'pt-PT' ? 'Modelo blockout provisório' : 'Provisional blockout model'}
        </span>
      )}
    </aside>
  );
};
