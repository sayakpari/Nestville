import { useState } from 'react';
import EnquiriesPanel from '../components/engagement/EnquiriesPanel';
import AgreementsList from '../components/engagement/AgreementsList';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { OwnerListing, PropertyStatus, StatusAction } from '@nestville/shared';
import { useAuth } from '../auth/context';
import { useListingActions, useOwnerListings, useOwnerStats } from '../hooks/useOwner';
import { ApiError } from '../lib/api';
import { formatINR } from '../lib/format';

const STATUS_STYLE: Record<PropertyStatus, string> = {
  draft: 'bg-gray-200 text-gray-800',
  pending: 'bg-yellow-100 text-yellow-900',
  live: 'bg-green-100 text-green-800',
  paused: 'bg-blue-100 text-blue-900',
  rejected: 'bg-red-100 text-red-800',
};

/** Owner dashboard: listings, enquiry inbox, agreement requests and stats. */
export default function OwnerDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash;
  const [params, setParams] = useSearchParams();
  const tabs = [
    { key: 'listings', label: t('owner.tabs.listings'), render: () => <ListingsTab /> },
    { key: 'enquiries', label: t('owner.tabs.enquiries'), render: () => <EnquiriesPanel /> },
    { key: 'agreements', label: t('owner.tabs.agreements'), render: () => <AgreementsList /> },
    { key: 'stats', label: t('owner.tabs.stats'), render: () => <StatsTab /> },
  ];
  const active = tabs.find((x) => x.key === params.get('tab')) ?? tabs[0]!;

  return (
    <div className="min-h-screen bg-purple-50/40">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-purple-700 sm:text-3xl">
            {t('owner.title', { name: user?.name.split(' ')[0] ?? '' })}
          </h1>
          <Link
            to="/list-property"
            className="inline-flex min-h-11 items-center rounded-full bg-purple-500 px-5 font-semibold text-white hover:bg-purple-600"
          >
            + {t('owner.newListing')}
          </Link>
        </div>
        {flash && (
          <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-green-800">
            {flash}
          </p>
        )}
        <div
          role="tablist"
          aria-label={t('owner.tabsLabel')}
          className="mt-6 flex gap-2 overflow-x-auto border-b border-purple-200"
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={tab.key === active.key}
              aria-controls={`panel-${tab.key}`}
              onClick={() => setParams({ tab: tab.key }, { replace: true })}
              className={`min-h-11 whitespace-nowrap border-b-2 px-4 font-medium ${tab.key === active.key ? 'border-purple-600 text-purple-700' : 'border-transparent text-gray-600 hover:text-purple-700'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={`panel-${active.key}`}
          aria-labelledby={`tab-${active.key}`}
          className="pt-6"
        >
          {active.render()}
        </div>
      </div>
    </div>
  );
}

function ListingsTab() {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useOwnerListings();
  if (isPending) return <p>{t('common.loading')}</p>;
  if (isError)
    return (
      <p role="alert" className="text-red-700">
        {t('common.loadError')}{' '}
        <button type="button" className="min-h-11 underline" onClick={() => void refetch()}>
          {t('common.retry')}
        </button>
      </p>
    );
  if (!data.length)
    return (
      <div className="rounded-2xl bg-white p-10 text-center shadow">
        <p className="text-lg font-semibold">{t('owner.empty')}</p>
        <Link
          to="/list-property"
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-purple-500 px-5 font-semibold text-white"
        >
          {t('owner.newListing')}
        </Link>
      </div>
    );
  return (
    <ul className="space-y-4" role="list">
      {data.map((l) => (
        <ListingRow key={l.id} l={l} />
      ))}
    </ul>
  );
}

function ListingRow({ l }: { l: OwnerListing }) {
  const { t } = useTranslation();
  const { status, patch, remove } = useListingActions();
  const [beds, setBeds] = useState<Record<number, number>>(() =>
    Object.fromEntries(l.occupancy.map((o) => [o.sharing, o.bedsAvailable])),
  );
  const [error, setError] = useState('');
  const bedsChanged = l.occupancy.some((o) => beds[o.sharing] !== o.bedsAvailable);

  const run = async (action: StatusAction) => {
    setError('');
    try {
      await status.mutateAsync({ id: l.id, action });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.fields.length
            ? `${err.message}: ${err.fields.map((f) => f.message).join('; ')}`
            : err.message
          : t('common.loadError'),
      );
    }
  };
  const saveBeds = async () => {
    setError('');
    try {
      await patch.mutateAsync({
        id: l.id,
        body: {
          occupancy: l.occupancy.map((o) => ({ ...o, bedsAvailable: beds[o.sharing] ?? 0 })),
        },
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };
  const del = async () => {
    if (!window.confirm(t('owner.confirmDelete', { title: l.title || t('owner.untitled') })))
      return;
    try {
      await remove.mutateAsync(l.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };

  const busy = status.isPending || patch.isPending || remove.isPending;
  const btn = 'min-h-11 rounded-lg border px-3 text-sm font-medium disabled:opacity-50';

  return (
    <li className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow sm:flex-row">
      {l.photos[0] ? (
        <img
          src={l.photos[0].url}
          alt=""
          className="h-32 w-full rounded-lg object-cover sm:w-44"
          loading="lazy"
        />
      ) : (
        <div
          className="flex h-32 w-full items-center justify-center rounded-lg bg-purple-100 text-3xl sm:w-44"
          aria-hidden
        >
          🏠
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-gray-900">{l.title || t('owner.untitled')}</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[l.status]}`}
          >
            {t(`status.${l.status}`)}
          </span>
          {l.verified && (
            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">
              ✓ {t('card.verified')}
            </span>
          )}
        </div>
        <p className="text-sm text-gray-600">
          {[l.locality, l.minRent ? `${t('property.from')} ${formatINR(l.minRent)}` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p className="mt-1 text-sm text-gray-600">
          {t('owner.counts', {
            views: l.views,
            enquiries: l.enquiries,
            requests: l.agreementRequests,
          })}
        </p>
        {l.rejectionReason && (
          <p className="mt-2 rounded bg-red-50 p-2 text-sm text-red-800">
            {t('owner.rejected', { reason: l.rejectionReason })}
          </p>
        )}

        {l.occupancy.length > 0 && l.status !== 'draft' && (
          <fieldset className="mt-3">
            <legend className="text-sm font-medium text-gray-800">{t('owner.bedsFree')}</legend>
            <div className="mt-1 flex flex-wrap items-end gap-3">
              {l.occupancy.map((o) => (
                <label key={o.sharing} className="text-xs text-gray-600">
                  {t('sharing.n', { count: o.sharing })}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={beds[o.sharing] ?? 0}
                    onChange={(e) =>
                      setBeds((b) => ({
                        ...b,
                        [o.sharing]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="mt-1 block h-11 w-20 rounded-lg border border-gray-300 px-2 text-base text-gray-900"
                  />
                </label>
              ))}
              {bedsChanged && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveBeds()}
                  className={`${btn} border-purple-500 bg-purple-500 text-white`}
                >
                  {t('owner.saveBeds')}
                </button>
              )}
            </div>
          </fieldset>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to={`/owner/listings/${l.id}/edit`}
            className={`${btn} inline-flex items-center border-purple-500 text-purple-700`}
          >
            {l.status === 'draft' ? t('owner.continue') : t('owner.edit')}
          </Link>
          {l.status === 'live' && (
            <>
              <Link
                to={`/property/${l.id}`}
                className={`${btn} inline-flex items-center border-gray-300 text-gray-800`}
              >
                {t('owner.view')}
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run('pause')}
                className={`${btn} border-gray-300 text-gray-800`}
              >
                {t('owner.pause')}
              </button>
            </>
          )}
          {l.status === 'paused' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run('resume')}
              className={`${btn} border-green-600 text-green-800`}
            >
              {t('owner.resume')}
            </button>
          )}
          {l.status === 'rejected' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run('submit')}
              className={`${btn} border-purple-500 text-purple-700`}
            >
              {t('owner.resubmit')}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void del()}
            className={`${btn} border-red-300 text-red-700`}
          >
            {t('owner.delete')}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

function StatsTab() {
  const { t } = useTranslation();
  const { data, isPending, isError } = useOwnerStats();
  if (isPending) return <p>{t('common.loading')}</p>;
  if (isError) return <p role="alert">{t('common.loadError')}</p>;
  const cards = [
    ['listings', data.totals.listings],
    ['live', data.totals.live],
    ['views', data.totals.views],
    ['enquiries', data.totals.enquiries],
    ['requests', data.totals.agreementRequests],
  ] as const;
  return (
    <>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {cards.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white p-4 text-center shadow">
            <dt className="text-sm text-gray-600">{t(`owner.stats.${k}`)}</dt>
            <dd className="text-3xl font-bold text-purple-700">{v}</dd>
          </div>
        ))}
      </dl>
      {data.listings.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow">
          <table className="w-full min-w-[520px] text-sm">
            <caption className="sr-only">{t('owner.stats.perListing')}</caption>
            <thead className="bg-purple-50 text-left">
              <tr>
                <th scope="col" className="p-3">
                  {t('owner.stats.listing')}
                </th>
                <th scope="col" className="p-3">
                  {t('owner.stats.status')}
                </th>
                <th scope="col" className="p-3 text-right">
                  {t('owner.stats.views')}
                </th>
                <th scope="col" className="p-3 text-right">
                  {t('owner.stats.enquiries')}
                </th>
                <th scope="col" className="p-3 text-right">
                  {t('owner.stats.requests')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.listings.map((l) => (
                <tr key={l.id} className="border-t">
                  <th scope="row" className="p-3 text-left font-normal">
                    {l.title}
                  </th>
                  <td className="p-3">{t(`status.${l.status}`)}</td>
                  <td className="p-3 text-right tabular-nums">{l.views}</td>
                  <td className="p-3 text-right tabular-nums">{l.enquiries}</td>
                  <td className="p-3 text-right tabular-nums">{l.agreementRequests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
