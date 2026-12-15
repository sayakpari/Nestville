import { lazy } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import HeroSearch from '../components/home/HeroSearch';
import PopularNear from '../components/home/PopularNear';
import WhenVisible from '../components/WhenVisible';
import Slider from '../components/home/Slider';
import CardGrid, { CardSkeletons } from '../components/CardGrid';
import { useSearch } from '../hooks/useProperties';
import { searchHref } from '../lib/searchParams';

const ContactSection = lazy(() => import('../components/home/ContactSection'));

const RECENT_QUERY = { sort: 'newest', limit: '8' };

/** Legacy Home order: SearchList hero → Popular near → results → ContactUs → Slider. */
export default function HomePage() {
  const { t } = useTranslation();
  const recent = useSearch(RECENT_QUERY);
  return (
    <>
      <HeroSearch />
      <PopularNear />
      <section aria-labelledby="recent-title" className="px-4 pb-12 sm:px-6">
        <h2
          id="recent-title"
          className="mt-10 text-center text-3xl font-bold text-purple-500 sm:text-4xl"
        >
          {t('home.recentTitle')}
        </h2>
        <div className="p-0 pt-6 sm:p-6">
          {recent.isPending ? (
            <CardSkeletons />
          ) : recent.isError ? (
            <div
              role="alert"
              className="mx-auto max-w-md rounded-lg bg-red-50 p-4 text-center text-red-800"
            >
              {t('common.loadError')}{' '}
              <button
                type="button"
                onClick={() => void recent.refetch()}
                className="font-semibold underline"
              >
                {t('common.retry')}
              </button>
            </div>
          ) : recent.data.items.length === 0 ? (
            <p className="text-center text-gray-600">{t('home.noListings')}</p>
          ) : (
            <CardGrid items={recent.data.items} />
          )}
        </div>
        <div className="text-center">
          <Link
            to={searchHref({})}
            className="inline-flex min-h-11 items-center rounded-full bg-purple-600 px-6 py-3 font-semibold text-white shadow-md hover:bg-purple-700"
          >
            {t('home.seeAll')}
          </Link>
        </div>
      </section>
      <WhenVisible minHeight={560}>
        <ContactSection />
      </WhenVisible>
      <Slider />
    </>
  );
}
