import { Suspense, lazy, useId, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  FaCheckCircle,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaShieldAlt,
  FaStar,
  FaTimesCircle,
} from 'react-icons/fa';
import { costBreakdown, type PropertyDetail } from '@nestville/shared';
import PhotoGallery from '../components/property/PhotoGallery';
import CostBreakdown from '../components/property/CostBreakdown';
import VideoSection from '../components/property/VideoSection';
import TenantActions from '../components/engagement/TenantActions';
import ReviewsSection from '../components/property/ReviewsSection';
import ReportButton from '../components/property/ReportButton';

const TourViewer = lazy(() => import('../components/property/TourViewer'));
const LocationMap = lazy(() => import('../components/property/LocationMap'));
import SaveButton from '../components/SaveButton';
import PageLoader from '../components/PageLoader';
import { useProperty } from '../hooks/useProperties';
import { useInstitutions } from '../hooks/useInstitutions';
import { useAuth } from '../auth/context';
import { ApiError } from '../lib/api';
import { formatCommute, formatINR, formatKm, formatTime } from '../lib/format';

const card = 'rounded-2xl bg-white p-5 shadow sm:p-6';
const h2 = 'mb-4 text-xl font-bold text-purple-700';

function Yes({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? (
        <FaCheckCircle className="mt-0.5 shrink-0 text-green-600" aria-hidden />
      ) : (
        <FaTimesCircle className="mt-0.5 shrink-0 text-gray-400" aria-hidden />
      )}
      <span className={ok ? 'text-gray-800' : 'text-gray-500'}>
        <span className="sr-only">{ok ? '✓ ' : '✗ '}</span>
        {children}
      </span>
    </li>
  );
}

export default function PropertyPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const near = params.get('near');
  const { data: p, isPending, isError, error, refetch } = useProperty(id, near);

  if (isPending) return <PageLoader />;
  if (isError) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-purple-700">
          {missing ? t('property.notFound') : t('common.loadError')}
        </h1>
        <p className="mt-2 text-gray-600">{missing ? t('property.notFoundText') : ''}</p>
        <div className="mt-6 flex justify-center gap-3">
          {!missing && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="min-h-11 rounded-full border-2 border-purple-500 px-5 text-purple-700"
            >
              {t('common.retry')}
            </button>
          )}
          <Link
            to="/search"
            className="inline-flex min-h-11 items-center rounded-full bg-purple-500 px-5 font-semibold text-white"
          >
            {t('property.backToSearch')}
          </Link>
        </div>
      </div>
    );
  }
  return <PropertyView p={p} />;
}

function PropertyView({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  const { data: institutions = [] } = useInstitutions();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const collegeSelectId = useId();
  const fromInst = institutions.find(
    (i) => i.id === (params.get('near') ?? p.nearestInstitutionId),
  );
  const commute = formatCommute(p.commute, t);
  const cheapest = [...p.occupancy].sort((a, b) => a.rent - b.rent)[0];
  const [sharing, setSharing] = useState<number | undefined>(cheapest?.sharing);
  const cost = costBreakdown(p, sharing);
  const closing = formatTime(p.rules.closingTime);

  return (
    <div className="bg-purple-50/40 pb-16">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <nav aria-label={t('property.breadcrumb')} className="mb-3 text-sm">
          {location.key !== 'default' ? (
            <button
              type="button"
              onClick={() => void navigate(-1)}
              className="min-h-11 text-purple-700 underline"
            >
              ← {t('property.back')}
            </button>
          ) : (
            <Link
              to="/search"
              className="inline-flex min-h-11 items-center text-purple-700 underline"
            >
              ← {t('property.backToSearch')}
            </Link>
          )}
        </nav>

        <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex flex-wrap gap-2 text-xs font-semibold">
              {p.brokerFree && (
                <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">
                  {t('card.brokerFree')}
                </span>
              )}
              {p.verified && (
                <span className="rounded-full bg-purple-100 px-3 py-1 text-purple-800">
                  ✓ {t('card.verified')}
                </span>
              )}
              {p.isSample && (
                <span className="rounded-full bg-gray-200 px-3 py-1 text-gray-800">
                  {t('card.sample')}
                </span>
              )}
              {p.status !== 'live' && (
                <span className="rounded-full bg-yellow-100 px-3 py-1 text-yellow-900">
                  {t(`status.${p.status}`)}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-gray-900 sm:text-3xl">{p.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-gray-600">
              <span>
                <FaMapMarkerAlt className="mr-1 inline text-purple-600" aria-hidden />
                {p.locality}, {p.city}
              </span>
              <span>
                {t(`type.${p.type}`)} · {t(`gender.${p.gender}`)} · {t(`space.${p.space}`)}
              </span>
              {p.ratingCount > 0 && (
                <span className="font-semibold text-yellow-600">
                  <FaStar className="mr-1 inline" aria-hidden />
                  {p.ratingAvg.toFixed(1)} ({t('property.reviews', { count: p.ratingCount })})
                </span>
              )}
            </p>
          </div>
          <SaveButton propertyId={p.id} title={p.title} className="border border-gray-200" />
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <PhotoGallery photos={p.photos} title={p.title} />

            {(p.tour360.length > 0 || p.videoUrl) && <MediaSection p={p} />}

            <section className={card} aria-labelledby="about-h">
              <h2 id="about-h" className={h2}>
                {t('property.about')}
              </h2>
              <p className="whitespace-pre-line text-gray-800">{p.description}</p>
              {p.highlights.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-2" role="list">
                  {p.highlights.map((h) => (
                    <li
                      key={h}
                      className="rounded-full border-2 border-purple-500 px-3 py-1 text-sm font-medium text-purple-700"
                    >
                      {t(`highlight.${h}`)}
                    </li>
                  ))}
                </ul>
              )}
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {(['guests', 'bedrooms', 'beds', 'bathrooms'] as const).map((k) => (
                  <div key={k} className="rounded-lg bg-purple-50 p-3 text-center">
                    <dt className="text-gray-600">{t(`basics.${k}`)}</dt>
                    <dd className="text-lg font-bold text-gray-900">{p.basics[k]}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={card} aria-labelledby="price-h">
              <h2 id="price-h" className={h2}>
                {t('property.prices')}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b text-left text-gray-600">
                      <th scope="col" className="py-2 font-medium">
                        {t('property.sharing')}
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        {t('property.rent')}
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        {t('property.deposit')}
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        {t('property.bedsFree')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.occupancy.map((o) => (
                      <tr key={o.sharing} className="border-b border-gray-100">
                        <th scope="row" className="py-2 text-left font-normal">
                          {p.space === 'entire'
                            ? t('property.wholePlace')
                            : t('sharing.n', { count: o.sharing })}
                        </th>
                        <td className="py-2 text-right tabular-nums">{formatINR(o.rent)}</td>
                        <td className="py-2 text-right tabular-nums">{formatINR(o.deposit)}</td>
                        <td className="py-2 text-right">
                          {o.bedsAvailable > 0 ? (
                            o.bedsAvailable
                          ) : (
                            <span className="text-red-700">{t('property.full')}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={card} aria-labelledby="rules-h">
              <h2 id="rules-h" className={h2}>
                {t('property.rulesTitle')}
              </h2>
              <ul className="grid gap-2 sm:grid-cols-2" role="list">
                <li className="text-gray-800">
                  <strong>{t('rules.closing')}:</strong> {closing ?? t('rules.noCurfew')}
                </li>
                <li className="text-gray-800">
                  <strong>{t('rules.visitorsLabel')}:</strong>{' '}
                  {t(`rules.visitors.${p.rules.visitors}`)}
                </li>
                <Yes ok={p.rules.overnightGuests}>{t('rules.overnightGuests')}</Yes>
                <Yes ok={p.rules.smoking}>{t('rules.smoking')}</Yes>
                <Yes ok={p.rules.alcohol}>{t('rules.alcohol')}</Yes>
                {p.rules.quietHours && (
                  <li className="text-gray-800">
                    <strong>{t('rules.quietHours')}:</strong> {p.rules.quietHours}
                  </li>
                )}
              </ul>
              {p.rules.otherRules.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-gray-700">
                  {p.rules.otherRules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className={card} aria-labelledby="safety-h">
              <h2 id="safety-h" className={h2}>
                <FaShieldAlt className="mr-2 inline" aria-hidden />
                {t('property.safety')}
              </h2>
              <ul className="grid gap-2 sm:grid-cols-2" role="list">
                {(
                  [
                    'cctv',
                    'guard',
                    'gatedEntry',
                    'biometricEntry',
                    'femaleCaretaker',
                    'fireExit',
                  ] as const
                ).map((k) => (
                  <Yes key={k} ok={p.security[k]}>
                    {t(`security.${k}`)}
                  </Yes>
                ))}
              </ul>
            </section>

            <section className={card} aria-labelledby="living-h">
              <h2 id="living-h" className={h2}>
                {t('property.living')}
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 font-semibold text-gray-900">{t('property.food')}</h3>
                  <p className="text-gray-800">
                    {p.food.type === 'none'
                      ? t('food.none')
                      : t('food.summary', {
                          kind: t(`food.${p.food.type}`),
                          meals: p.food.mealsPerDay,
                          amount: formatINR(p.food.chargeMonthly),
                        })}
                  </p>
                  {p.food.menuNote && (
                    <p className="mt-1 text-sm text-gray-600">{p.food.menuNote}</p>
                  )}
                </div>
                <div>
                  <h3 className="mb-2 font-semibold text-gray-900">{t('property.power')}</h3>
                  <ul className="space-y-1" role="list">
                    <li className="text-gray-800">
                      {p.utilities.electricity === 'included'
                        ? t('utilities.electricityIncluded')
                        : t('utilities.electricityMetered', { rate: p.utilities.ratePerUnit ?? 0 })}
                    </li>
                    <Yes ok={p.utilities.inverterBackup}>
                      {t('utilities.inverter')}
                      {p.utilities.inverterBackup && p.utilities.inverterCharge
                        ? ` (${formatINR(p.utilities.inverterCharge)}${t('card.perMonthShort')})`
                        : ''}
                    </Yes>
                    <Yes ok={p.utilities.wifi}>
                      {t('utilities.wifi')}
                      {p.utilities.wifi && p.utilities.wifiCharge
                        ? ` (${formatINR(p.utilities.wifiCharge)}${t('card.perMonthShort')})`
                        : ''}
                    </Yes>
                    <Yes ok={p.utilities.water24x7}>{t('utilities.water')}</Yes>
                  </ul>
                </div>
              </div>
              {p.amenities.length > 0 && (
                <>
                  <h3 className="mb-2 mt-5 font-semibold text-gray-900">
                    {t('property.amenities')}
                  </h3>
                  <ul className="flex flex-wrap gap-2" role="list">
                    {p.amenities.map((a) => (
                      <li
                        key={a}
                        className="rounded-full bg-purple-100 px-3 py-1 text-sm text-purple-900"
                      >
                        {t(`amenity.${a}`)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className={card} aria-labelledby="where-h">
              <h2 id="where-h" className={h2}>
                {t('property.where')}
              </h2>
              {p.addressVisible ? (
                <address className="not-italic text-gray-800">
                  {[
                    p.address.line1,
                    p.address.street,
                    p.address.landmark,
                    p.address.locality,
                    p.address.city,
                    p.address.state,
                    p.address.pin,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </address>
              ) : (
                <p className="text-gray-800">
                  {p.locality}, {p.city}
                  <span className="mt-1 block text-sm text-gray-600">
                    {t('property.addressHidden')}
                  </span>
                </p>
              )}
              <div className="mt-4 rounded-xl bg-purple-50 p-4">
                <label
                  htmlFor={collegeSelectId}
                  className="block text-sm font-medium text-gray-800"
                >
                  {t('property.commuteTo')}
                </label>
                <select
                  id={collegeSelectId}
                  value={fromInst?.id ?? ''}
                  onChange={(e) =>
                    setParams(
                      (prev) => {
                        const next = new URLSearchParams(prev);
                        if (e.target.value) next.set('near', e.target.value);
                        else next.delete('near');
                        return next;
                      },
                      { replace: true },
                    )
                  }
                  className="mt-1 block min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 sm:max-w-md"
                >
                  {!fromInst && <option value="">{t('property.pickCollege')}</option>}
                  {institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
                {fromInst && p.distanceKm !== null && (
                  <p className="mt-2 text-gray-800" aria-live="polite">
                    {t('property.distanceFrom', {
                      km: formatKm(p.distanceKm),
                      place: fromInst.shortName,
                    })}
                    {commute ? ` · ${commute}` : ''}
                    {p.commute?.via
                      ? ` (${t('property.viaMetro', { station: p.commute.via })})`
                      : ''}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-600">{t('property.commuteNote')}</p>
              </div>
              <div className="mt-4">
                <Suspense
                  fallback={<div className="h-72 animate-pulse rounded-xl bg-purple-100" />}
                >
                  <LocationMap
                    point={p.location}
                    exact={p.addressVisible}
                    college={fromInst ? { ...fromInst.location, name: fromInst.name } : null}
                  />
                </Suspense>
              </div>
              {p.nearby.length > 0 && (
                <>
                  <h3 className="mb-2 mt-5 font-semibold text-gray-900">{t('property.nearby')}</h3>
                  <ul className="grid gap-1 text-sm sm:grid-cols-2" role="list">
                    {p.nearby.map((n) => (
                      <li key={`${n.kind}-${n.name}`} className="text-gray-800">
                        <span className="font-medium">{t(`nearby.${n.kind}`)}:</span> {n.name} (
                        {formatKm(n.distanceKm)})
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
            <ReviewsSection p={p} className={card} />
          </div>

          <aside className="lg:col-span-1">
            <div className={`${card} sticky top-20 space-y-5`}>
              <div>
                <p className="text-sm text-gray-600">{t('property.from')}</p>
                <p className="text-3xl font-extrabold text-gray-900">
                  {formatINR(cheapest?.rent ?? 0)}
                  <span className="text-base font-normal text-gray-600"> {t('card.perMonth')}</span>
                </p>
              </div>
              {p.occupancy.length > 1 && (
                <div>
                  <label
                    htmlFor="cost-sharing"
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    {t('cost.forSharing')}
                  </label>
                  <select
                    id="cost-sharing"
                    value={sharing}
                    onChange={(e) => setSharing(Number(e.target.value))}
                    className="min-h-11 w-full rounded-lg border border-gray-300 px-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    {p.occupancy.map((o) => (
                      <option key={o.sharing} value={o.sharing}>
                        {t('sharing.n', { count: o.sharing })} – {formatINR(o.rent)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <h2 className="mb-2 font-semibold text-gray-900">{t('cost.title')}</h2>
                <CostBreakdown
                  cost={cost}
                  context={{
                    foodType: p.food.type,
                    electricity: p.utilities.electricity,
                    ratePerUnit: p.utilities.ratePerUnit,
                    inverterBackup: p.utilities.inverterBackup,
                    wifi: p.utilities.wifi,
                  }}
                />
              </div>
              <OwnerBox p={p} />
              {user && !p.viewer.isOwner && <ReportButton propertyId={p.id} />}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function MediaSection({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  const [tourOpen, setTourOpen] = useState(false);
  return (
    <section className={card} aria-labelledby="media-h">
      <h2 id="media-h" className={h2}>
        {p.tour360.length > 0 ? t('tour.title') : t('video.title')}
      </h2>
      {p.tour360.length > 0 &&
        (tourOpen ? (
          <Suspense
            fallback={<div className="h-72 animate-pulse rounded-xl bg-gray-800 sm:h-[26rem]" />}
          >
            <TourViewer tours={p.tour360} />
          </Suspense>
        ) : (
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="group relative flex h-56 w-full items-center justify-center overflow-hidden rounded-xl bg-gray-900"
          >
            <img
              src={p.tour360[0]!.url}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-70"
            />
            <span className="relative rounded-full bg-purple-600 px-6 py-3 font-semibold text-white shadow-lg group-hover:bg-purple-700 group-focus-visible:ring-4 group-focus-visible:ring-white">
              {t('tour.open', { count: p.tour360.length })}
            </span>
          </button>
        ))}
      {p.videoUrl && (
        <div className={p.tour360.length > 0 ? 'mt-6' : ''}>
          {p.tour360.length > 0 && (
            <h3 className="mb-2 font-semibold text-gray-900">{t('video.title')}</h3>
          )}
          <VideoSection url={p.videoUrl} title={p.title} />
        </div>
      )}
    </section>
  );
}

/** Owner details and the tenant's actions (message, request an agreement). */
function OwnerBox({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  return (
    <div className="space-y-3 border-t pt-4">
      <p className="text-sm text-gray-700">
        {t('property.listedBy')} <strong>{p.owner.name}</strong>
      </p>
      {p.owner.phone ? (
        <a
          href={`tel:${p.owner.phone}`}
          className="flex min-h-11 items-center gap-2 font-semibold text-purple-700"
        >
          <FaPhoneAlt aria-hidden /> {p.owner.phone}
        </a>
      ) : (
        <p className="text-xs text-gray-600">{t('property.phoneHidden')}</p>
      )}
      {p.viewer.isOwner ? (
        <Link
          to="/owner"
          className="flex min-h-11 w-full items-center justify-center rounded-full bg-purple-500 font-semibold text-white hover:bg-purple-600"
        >
          {t('property.manage')}
        </Link>
      ) : !user ? (
        <Link
          to="/login"
          state={{ from: location.pathname + location.search }}
          className="flex min-h-11 w-full items-center justify-center rounded-full bg-purple-500 font-semibold text-white hover:bg-purple-600"
        >
          {t('property.loginToEnquire')}
        </Link>
      ) : user.role === 'tenant' ? (
        <TenantActions p={p} />
      ) : null}
    </div>
  );
}
