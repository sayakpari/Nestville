import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import slide1 from '../../assets/slider/slide-1.webp';
import slide2 from '../../assets/slider/slide-2.webp';
import slide3 from '../../assets/slider/slide-3.webp';
import mess from '../../assets/listing/mess.jpg';
import pg from '../../assets/listing/pg.jpg';
import flat from '../../assets/listing/flat.jpg';
import { searchHref } from '../../lib/searchParams';

const SLIDES = [
  { key: 'brokerFree', img: slide2, to: '/about' },
  { key: 'mess', img: mess, to: searchHref({ type: 'mess' }) },
  { key: 'realCost', img: slide1, to: searchHref({ sort: 'cost' }) },
  { key: 'pg', img: pg, to: searchHref({ type: 'pg' }) },
  { key: 'tours', img: slide3, to: searchHref({}) },
  { key: 'flat', img: flat, to: searchHref({ type: 'flat' }) },
] as const;

/** Legacy Slider: 3 slides per view (1 on mobile), scroll-snap instead of Swiper. */
export default function Slider() {
  const { t } = useTranslation();
  const track = useRef<HTMLUListElement>(null);
  const scroll = (dir: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };
  return (
    <section aria-labelledby="slider-title" className="m-4 p-2">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="slider-title" className="text-2xl font-bold text-purple-700">
          {t('slider.title')}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => scroll(-1)}
            aria-label={t('slider.prev')}
            className="h-11 w-11 rounded-full bg-purple-100 text-purple-700 hover:bg-purple-200"
          >
            &#10094;
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            aria-label={t('slider.next')}
            className="h-11 w-11 rounded-full bg-purple-100 text-purple-700 hover:bg-purple-200"
          >
            &#10095;
          </button>
        </div>
      </div>
      <ul
        ref={track}
        role="list"
        className="flex snap-x snap-mandatory gap-[30px] overflow-x-auto scroll-smooth pb-4 [scrollbar-width:thin]"
      >
        {SLIDES.map((s) => (
          <li key={s.key} className="w-full shrink-0 snap-start md:w-[calc((100%-60px)/3)]">
            <Link
              to={s.to}
              className="group relative block h-60 overflow-hidden rounded-xl shadow-md"
            >
              <img
                src={s.img}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 text-white">
                <span className="block text-lg font-semibold">{t(`slider.${s.key}.title`)}</span>
                <span className="block text-sm text-white/90">{t(`slider.${s.key}.text`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
