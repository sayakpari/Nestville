import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useInstitutions } from '../../hooks/useInstitutions';
import { searchHref } from '../../lib/searchParams';

/** "Popular near" chips: one tap searches around a college or office. */
export default function PopularNear() {
  const { t } = useTranslation();
  const { data = [], isLoading } = useInstitutions();
  if (!isLoading && !data.length) return null;
  return (
    <section aria-labelledby="popular-near" className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h2 id="popular-near" className="text-center text-lg font-semibold text-purple-700">
        {t('home.popularNear')}
      </h2>
      <ul className="mt-4 flex flex-wrap justify-center gap-3" role="list">
        {isLoading
          ? Array.from({ length: 6 }, (_, i) => (
              <li
                key={i}
                className="h-11 w-28 animate-pulse rounded-full border-2 border-purple-200"
                aria-hidden
              />
            ))
          : data.map((inst) => (
              <li key={inst.id}>
                <Link
                  to={searchHref({ near: inst.id, nearLabel: inst.shortName, sort: 'distance' })}
                  className="inline-flex min-h-11 items-center rounded-full border-2 border-purple-500 px-4 py-2 text-sm font-medium text-purple-700 transition hover:bg-purple-600 hover:text-white"
                  title={inst.name}
                >
                  {inst.shortName}
                </Link>
              </li>
            ))}
      </ul>
    </section>
  );
}
