import { HIGH_PRIORITY } from '../../lib/dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MediaItem } from '@nestville/shared';

/** Main photo with ‹ › controls and a row of thumbnails (keyboard: ← → on the main image). */
export default function PhotoGallery({ photos, title }: { photos: MediaItem[]; title: string }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  if (!photos.length) {
    return (
      <div
        className="flex h-72 items-center justify-center rounded-2xl bg-purple-100 text-5xl"
        aria-hidden
      >
        🏠
      </div>
    );
  }
  const step = (d: number) => setIndex((i) => (i + d + photos.length) % photos.length);
  const current = photos[index]!;
  return (
    <div>
      <div
        className="relative overflow-hidden rounded-2xl bg-purple-50"
        tabIndex={0}
        role="group"
        aria-roledescription={t('gallery.carousel')}
        aria-label={t('card.photoAlt', { title, n: index + 1, total: photos.length })}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') step(-1);
          if (e.key === 'ArrowRight') step(1);
        }}
      >
        <img
          src={current.url}
          alt={t('card.photoAlt', { title, n: index + 1, total: photos.length })}
          className="aspect-[4/3] w-full object-cover sm:aspect-[16/9]"
          {...HIGH_PRIORITY}
        />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={t('card.prevPhoto')}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 hover:bg-white"
            >
              &#10094;
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={t('card.nextPhoto')}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 hover:bg-white"
            >
              &#10095;
            </button>
            <span className="absolute bottom-3 right-3 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1" role="list">
          {photos.map((m, i) => (
            <li key={m.key} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={t('gallery.show', { n: i + 1 })}
                aria-current={i === index}
                className={`block overflow-hidden rounded-lg border-2 ${i === index ? 'border-purple-600' : 'border-transparent'}`}
              >
                <img src={m.url} alt="" loading="lazy" className="h-16 w-24 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
