import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PropertyCard as Card } from '@nestville/shared';
import SaveButton from './SaveButton';
import { cardTag, formatCommute, formatINR, formatKm } from '../lib/format';

interface Props {
  property: Card;
  /** Institution id the distance was measured from; carried to the detail page. */
  near?: string;
  /** First cards on the page load eagerly (better LCP), the rest lazily. */
  eager?: boolean;
}

/** Listing card in the legacy PgCarousel style: own photos with ‹ › arrows, heart, tag, rating. */
export default function PropertyCard({ property: p, near, eager = false }: Props) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const photos = p.photos.length ? p.photos : [];
  const photo = photos[index];
  const tag = cardTag(p);
  const href = `/property/${p.id}${near ? `?near=${near}` : ''}`;
  const commute = formatCommute(p.commute, t);
  const step = (d: number) => setIndex((i) => (i + d + photos.length) % photos.length);

  return (
    <article className="group relative overflow-hidden rounded-2xl bg-white shadow-lg transition hover:shadow-xl">
      <div className="relative h-64 bg-purple-50">
        {photo ? (
          <img
            src={photo.url}
            alt={t('card.photoAlt', { title: p.title, n: index + 1, total: photos.length })}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-purple-300" aria-hidden>
            🏠
          </div>
        )}
        <span className="absolute left-3 top-3 rounded bg-white px-2 py-1 text-xs font-semibold shadow">
          {tag === 'favourite'
            ? t('card.guestFavourite')
            : tag === 'verified'
              ? `✓ ${t('card.verified')}`
              : t('card.new')}
        </span>
        <SaveButton propertyId={p.id} title={p.title} className="absolute right-3 top-3 z-10" />
        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={t('card.prevPhoto')}
              className="absolute left-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/70 text-gray-800 opacity-90 hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              &#10094;
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={t('card.nextPhoto')}
              className="absolute right-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/70 text-gray-800 opacity-90 hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              &#10095;
            </button>
            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1" aria-hidden>
              {photos.map((m, i) => (
                <span
                  key={m.key}
                  className={`h-1.5 w-1.5 rounded-full ${i === index ? 'bg-white' : 'bg-white/50'}`}
                />
              ))}
            </div>
          </>
        )}
        {p.isSample && (
          <span className="absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[11px] text-white">
            {t('card.sample')}
          </span>
        )}
      </div>
      <div className="space-y-1 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-gray-900">
            <Link
              to={href}
              className="after:absolute after:inset-0 after:content-[''] focus:outline-none"
            >
              {p.title}
            </Link>
          </h3>
          {p.ratingCount > 0 && (
            <span
              className="shrink-0 text-sm font-semibold text-yellow-600"
              aria-label={t('card.rating', { rating: p.ratingAvg, count: p.ratingCount })}
            >
              ★ {p.ratingAvg.toFixed(1)}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-600">
          {[
            p.locality,
            p.distanceKm !== null ? `${formatKm(p.distanceKm)} ${t('card.approx')}` : null,
            commute,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="text-sm text-gray-500">
          {t(`type.${p.type}`)} · {t(`gender.${p.gender}`)}
          {p.brokerFree ? ` · ${t('card.brokerFree')}` : ''}
        </p>
        <p className="pt-1 text-gray-900">
          <span className="font-semibold">{formatINR(p.minRent)}</span>
          <span className="text-sm text-gray-600"> {t('card.perMonth')}</span>
          <span className="text-sm text-gray-600">
            {' · '}
            {t('card.allIn', { amount: formatINR(p.estimatedMonthlyCost) })}
          </span>
        </p>
      </div>
    </article>
  );
}
