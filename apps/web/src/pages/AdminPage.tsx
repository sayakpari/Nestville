import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminListing,
  AdminReview,
  AdminStats,
  AdminUser,
  ContactMessageItem,
  ReportItem,
} from '@nestville/shared';
import { api, ApiError } from '../lib/api';
import { formatDate, formatDateTime, formatINR } from '../lib/format';

const btn = 'min-h-11 rounded-lg border px-3 text-sm font-medium disabled:opacity-50';
const panel = 'rounded-2xl bg-white p-4 shadow';

function useAdmin<T>(key: unknown[], path: string, query?: Record<string, string>) {
  return useQuery({ queryKey: ['admin', ...key], queryFn: () => api<T>(path, { query }) });
}

function useAdminAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      path,
      method = 'PATCH',
      body,
    }: {
      path: string;
      method?: string;
      body: unknown;
    }) => api(path, { method, body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['search'] });
    },
  });
}

function Loading({
  q,
  children,
}: {
  q: { isPending: boolean; isError: boolean };
  children: () => React.ReactNode;
}) {
  const { t } = useTranslation();
  if (q.isPending) return <p>{t('common.loading')}</p>;
  if (q.isError) return <p role="alert">{t('common.loadError')}</p>;
  return <>{children()}</>;
}

function ListingsTab() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('pending');
  const q = useAdmin<{ items: AdminListing[] }>(['properties', status], '/admin/properties', {
    status,
  });
  const act = useAdminAction();
  const [error, setError] = useState('');
  const run = async (id: string, action: string, reason?: string) => {
    setError('');
    try {
      await act.mutateAsync({ path: `/properties/${id}/status`, body: { action, reason } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };
  const reject = (id: string) => {
    const reason = window.prompt(t('admin.rejectReason'));
    if (reason !== null) void run(id, 'reject', reason.trim() || undefined);
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('admin.filter')}>
        {['pending', 'reported', 'live', 'rejected', 'paused', 'draft'].map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-medium ${status === s ? 'border-purple-600 bg-purple-600 text-white' : 'border-purple-200 text-purple-800'}`}
          >
            {t(`admin.listingFilter.${s}`)}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <Loading q={q}>
        {() =>
          q.data!.items.length === 0 ? (
            <p className={panel}>{t('admin.nothing')}</p>
          ) : (
            <ul className="space-y-3" role="list">
              {q.data!.items.map((l) => (
                <li key={l.id} className={`${panel} flex flex-col gap-3 sm:flex-row`}>
                  {l.photos[0] && (
                    <img
                      src={l.photos[0].url}
                      alt=""
                      className="h-24 w-full rounded-lg object-cover sm:w-36"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/property/${l.id}`}
                        className="font-semibold text-gray-900 hover:underline"
                      >
                        {l.title || t('owner.untitled')}
                      </Link>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">
                        {t(`status.${l.status}`)}
                      </span>
                      {l.verified && (
                        <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-800">
                          ✓ {t('card.verified')}
                        </span>
                      )}
                      {l.openReports > 0 && (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
                          {t('admin.reportsCount', { count: l.openReports })}
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-gray-600">
                      {t(`type.${l.type}`)} · {l.locality} · {formatINR(l.minRent)} · {l.owner.name}{' '}
                      ({l.owner.email}) · {formatDate(l.updatedAt)}
                    </p>
                    {l.rejectionReason && (
                      <p className="text-sm text-red-700">
                        {t('owner.rejected', { reason: l.rejectionReason })}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(l.status === 'pending' || l.status === 'rejected') && (
                        <button
                          type="button"
                          disabled={act.isPending}
                          onClick={() => void run(l.id, 'approve')}
                          className={`${btn} border-green-600 bg-green-600 text-white`}
                        >
                          {t('admin.approve')}
                        </button>
                      )}
                      {(l.status === 'pending' || l.status === 'live') && (
                        <button
                          type="button"
                          disabled={act.isPending}
                          onClick={() => reject(l.id)}
                          className={`${btn} border-red-400 text-red-700`}
                        >
                          {l.status === 'live' ? t('admin.takeDown') : t('admin.reject')}
                        </button>
                      )}
                      {l.status === 'live' && (
                        <button
                          type="button"
                          disabled={act.isPending}
                          onClick={() => void run(l.id, l.verified ? 'unverify' : 'verify')}
                          className={`${btn} border-purple-500 text-purple-700`}
                        >
                          {l.verified ? t('admin.unverify') : t('admin.verify')}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loading>
    </div>
  );
}

function ReportsTab() {
  const { t } = useTranslation();
  const q = useAdmin<{ items: ReportItem[] }>(['reports'], '/admin/reports', { status: 'all' });
  const act = useAdminAction();
  return (
    <Loading q={q}>
      {() =>
        q.data!.items.length === 0 ? (
          <p className={panel}>{t('admin.nothing')}</p>
        ) : (
          <ul className="space-y-3" role="list">
            {q.data!.items.map((r) => (
              <li key={r.id} className={panel}>
                <p className="flex flex-wrap items-center gap-2">
                  <Link to={`/property/${r.property.id}`} className="font-semibold hover:underline">
                    {r.property.title}
                  </Link>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${r.status === 'open' ? 'bg-red-100 text-red-800' : 'bg-gray-100'}`}
                  >
                    {t(`admin.reportStatus.${r.status}`)}
                  </span>
                </p>
                <p className="mt-1 text-gray-800">“{r.reason}”</p>
                <p className="text-sm text-gray-600">
                  {r.reporter.name} · {formatDateTime(r.createdAt)}
                </p>
                <button
                  type="button"
                  disabled={act.isPending}
                  onClick={() =>
                    void act.mutateAsync({
                      path: `/admin/reports/${r.id}`,
                      body: { status: r.status === 'open' ? 'resolved' : 'open' },
                    })
                  }
                  className={`${btn} mt-2 border-gray-300`}
                >
                  {r.status === 'open' ? t('admin.resolve') : t('admin.reopen')}
                </button>
              </li>
            ))}
          </ul>
        )
      }
    </Loading>
  );
}

function ReviewsTab() {
  const { t } = useTranslation();
  const q = useAdmin<{ items: AdminReview[] }>(['reviews'], '/admin/reviews');
  const act = useAdminAction();
  return (
    <Loading q={q}>
      {() => (
        <ul className="space-y-3" role="list">
          {q.data!.items.map((r) => (
            <li key={r.id} className={`${panel} ${r.status === 'hidden' ? 'opacity-70' : ''}`}>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold">{'★'.repeat(r.rating)}</span>
                <span>{r.tenant.name}</span>·
                <Link to={`/property/${r.property.id}`} className="hover:underline">
                  {r.property.title}
                </Link>
                {r.status === 'hidden' && (
                  <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs">
                    {t('admin.hidden')}
                  </span>
                )}
              </p>
              <p className="mt-1 text-gray-800">{r.text}</p>
              <button
                type="button"
                disabled={act.isPending}
                onClick={() =>
                  void act.mutateAsync({
                    path: `/admin/reviews/${r.id}`,
                    body: { status: r.status === 'visible' ? 'hidden' : 'visible' },
                  })
                }
                className={`${btn} mt-2 border-gray-300`}
              >
                {r.status === 'visible' ? t('admin.hide') : t('admin.show')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Loading>
  );
}

function MessagesTab() {
  const { t } = useTranslation();
  const q = useAdmin<{ items: ContactMessageItem[] }>(['contact'], '/admin/contact');
  const act = useAdminAction();
  return (
    <Loading q={q}>
      {() =>
        q.data!.items.length === 0 ? (
          <p className={panel}>{t('admin.nothing')}</p>
        ) : (
          <ul className="space-y-3" role="list">
            {q.data!.items.map((m) => (
              <li
                key={m.id}
                className={`${panel} ${m.handled ? 'opacity-70' : 'border-l-4 border-purple-500'}`}
              >
                <p className="font-semibold">
                  {m.name} ·{' '}
                  <a href={`mailto:${m.email}`} className="text-purple-700 underline">
                    {m.email}
                  </a>
                  {m.mobile ? ` · ${m.mobile}` : ''}
                  {m.city ? ` · ${m.city}` : ''}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-gray-800">{m.message}</p>
                <p className="text-sm text-gray-600">{formatDateTime(m.createdAt)}</p>
                <button
                  type="button"
                  disabled={act.isPending}
                  onClick={() =>
                    void act.mutateAsync({
                      path: `/admin/contact/${m.id}`,
                      body: { handled: !m.handled },
                    })
                  }
                  className={`${btn} mt-2 border-gray-300`}
                >
                  {m.handled ? t('admin.markNew') : t('admin.markHandled')}
                </button>
              </li>
            ))}
          </ul>
        )
      }
    </Loading>
  );
}

function UsersTab() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const q = useAdmin<{ items: AdminUser[] }>(['users', search], '/admin/users', { q: search });
  return (
    <div>
      <label className="mb-3 block max-w-sm text-sm font-medium text-gray-800">
        {t('admin.searchUsers')}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="mt-1 block min-h-11 w-full rounded-lg border border-gray-300 px-3"
        />
      </label>
      <Loading q={q}>
        {() => (
          <div className="overflow-x-auto rounded-2xl bg-white shadow">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-purple-50 text-left">
                <tr>
                  <th scope="col" className="p-3">
                    {t('admin.name')}
                  </th>
                  <th scope="col" className="p-3">
                    {t('auth.email')}
                  </th>
                  <th scope="col" className="p-3">
                    {t('admin.role')}
                  </th>
                  <th scope="col" className="p-3">
                    {t('admin.joined')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {q.data!.items.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="p-3">{u.name}</td>
                    <td className="p-3">
                      {u.email}{' '}
                      {!u.emailVerified && (
                        <span className="text-xs text-gray-500">({t('admin.unverified')})</span>
                      )}
                    </td>
                    <td className="p-3">{t(`admin.roles.${u.role}`)}</td>
                    <td className="p-3">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loading>
    </div>
  );
}

function StatsTab() {
  const { t } = useTranslation();
  const q = useAdmin<AdminStats>(['stats'], '/admin/stats');
  return (
    <Loading q={q}>
      {() => {
        const s = q.data!;
        const cards: [string, number][] = [
          ['pending', s.properties.pending ?? 0],
          ['live', s.properties.live ?? 0],
          ['tenants', s.users.tenant ?? 0],
          ['owners', s.users.owner ?? 0],
          ['signed', s.agreements.signed ?? 0],
          ['requested', s.agreements.requested ?? 0],
          ['openReports', s.openReports],
          ['newMessages', s.newContactMessages],
        ];
        return (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {cards.map(([k, v]) => (
              <div key={k} className={`${panel} text-center`}>
                <dt className="text-sm text-gray-600">{t(`admin.stats.${k}`)}</dt>
                <dd className="text-3xl font-bold text-purple-700">{v}</dd>
              </div>
            ))}
          </dl>
        );
      }}
    </Loading>
  );
}

export default function AdminPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { key: 'listings', render: () => <ListingsTab /> },
    { key: 'reports', render: () => <ReportsTab /> },
    { key: 'reviews', render: () => <ReviewsTab /> },
    { key: 'messages', render: () => <MessagesTab /> },
    { key: 'users', render: () => <UsersTab /> },
    { key: 'stats', render: () => <StatsTab /> },
  ];
  const active = tabs.find((x) => x.key === params.get('tab')) ?? tabs[0]!;
  return (
    <div className="min-h-screen bg-purple-50/40">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-purple-700 sm:text-3xl">{t('admin.title')}</h1>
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
              {t(`admin.tabs.${tab.key}`)}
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
