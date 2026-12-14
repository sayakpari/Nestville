import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FaHome } from 'react-icons/fa';
import type { PropertyType } from '@nestville/shared';
import { useAuth } from '../auth/context';
import mess from '../assets/listing/mess.jpg';
import pg from '../assets/listing/pg.jpg';
import flat from '../assets/listing/flat.jpg';

const CARDS: { type: PropertyType; img?: string }[] = [
  { type: 'mess', img: mess },
  { type: 'pg', img: pg },
  { type: 'flat', img: flat },
  { type: 'other' },
];

/** Figure 7 of the report: "List your property on Nestville…" with four property types. */
export default function ListPropertyPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const start = (type: PropertyType) => {
    const target = `/owner/listings/new?type=${type}`;
    if (!user) void navigate('/login?mode=signup&role=owner', { state: { from: target } });
    else if (user.role === 'owner') void navigate(target);
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{t('listProperty.title')}</h1>
      <p className="mt-3 text-lg text-gray-700">{t('listProperty.subtitle')}</p>

      {user && user.role !== 'owner' && (
        <p role="status" className="mt-6 rounded-lg bg-yellow-50 p-4 text-yellow-900">
          {t('listProperty.notOwner')}
        </p>
      )}

      <ul className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4" role="list">
        {CARDS.map(({ type, img }) => (
          <li key={type} className="flex flex-col">
            <div className="flex aspect-[4/3] flex-col items-center justify-center border border-gray-800 bg-white p-3">
              {img ? (
                <img src={img} alt="" className="h-28 w-full object-contain sm:h-32" />
              ) : (
                <FaHome className="h-24 w-24 text-gray-900" aria-hidden />
              )}
              <span className="mt-1 font-semibold text-gray-900">
                {t(`listProperty.types.${type}`)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => start(type)}
              disabled={Boolean(user && user.role !== 'owner')}
              aria-label={`${t('listProperty.cta')}: ${t(`listProperty.types.${type}`)}`}
              className="mt-3 min-h-11 bg-purple-600 px-3 py-2 text-sm font-semibold text-white hover:bg-purple-700 focus-visible:ring-4 focus-visible:ring-purple-300 disabled:opacity-50"
            >
              {t('listProperty.cta')}
            </button>
          </li>
        ))}
      </ul>

      {user?.role === 'owner' && (
        <p className="mt-10 text-gray-700">
          {t('listProperty.haveListings')}{' '}
          <Link to="/owner" className="font-semibold text-purple-700 underline">
            {t('listProperty.goDashboard')}
          </Link>
        </p>
      )}
    </section>
  );
}
