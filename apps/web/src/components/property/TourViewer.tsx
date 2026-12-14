import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaItem } from '@nestville/shared';
import 'pannellum/build/pannellum.css';
import 'pannellum/build/pannellum.js';

/** 360° room views (Pannellum). Loaded only when the visitor opens the tour. */
export default function TourViewer({ tours }: { tours: MediaItem[] }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const box = useRef<HTMLDivElement>(null);
  const tour = tours[index];

  useEffect(() => {
    if (!box.current || !tour || !window.pannellum) return;
    const viewer = window.pannellum.viewer(box.current, {
      type: 'equirectangular',
      panorama: tour.url,
      autoLoad: true,
      compass: false,
      showFullscreenCtrl: true,
      hfov: 100,
      autoRotate: -2,
      autoRotateInactivityDelay: 4000,
      crossOrigin: 'anonymous',
      strings: { loadingLabel: t('tour.loading') },
    });
    viewer.on('load', () => setState('ready'));
    viewer.on('error', () => setState('error'));
    return () => {
      viewer.destroy();
      setState('loading');
    };
  }, [tour, t]);

  if (!tour) return null;
  return (
    <div>
      {tours.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t('tour.rooms')}>
          {tours.map((x, i) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-medium ${i === index ? 'border-purple-600 bg-purple-600 text-white' : 'border-purple-300 text-purple-800 hover:bg-purple-50'}`}
            >
              {x.roomLabel || t('tour.room', { n: i + 1 })}
            </button>
          ))}
        </div>
      )}
      <div className="h-72 w-full overflow-hidden rounded-xl bg-gray-900 sm:h-[26rem]">
        <div
          ref={box}
          className="h-full w-full"
          role="img"
          aria-label={t('tour.label', { room: tour.roomLabel || t('tour.room', { n: index + 1 }) })}
          tabIndex={0}
        />
      </div>
      <p className="mt-2 text-sm text-gray-600" aria-live="polite">
        {state === 'error' ? t('tour.error') : t('tour.help')}
      </p>
    </div>
  );
}
