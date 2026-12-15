import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import type { PropertyCard } from '@nestville/shared';
import { useAuth } from '../auth/context';
import { api } from '../lib/api';
import CardGrid from '../components/CardGrid';
import EnquiriesPanel from '../components/engagement/EnquiriesPanel';
import AgreementsList from '../components/engagement/AgreementsList';

function SavedTab() {
  const { t } = useTranslation();
  const { data, isPending, isError } = useQuery({
    queryKey: ['saved'],
    queryFn: async () => (await api<{ items: PropertyCard[] }>('/me/saved')).items,
  });
  if (isPending) return <p>{t('common.loading')}</p>;
  if (isError) return <p role="alert">{t('common.loadError')}</p>;
  if (!data.length)
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow">
        <p className="text-gray-700">{t('me.noSaved')}</p>
        <Link
          to="/search"
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-purple-500 px-5 font-semibold text-white"
        >
          {t('home.seeAll')}
        </Link>
      </div>
    );
  return <CardGrid items={data} cols={3} />;
}

/** Tenant dashboard: agreements, conversations with owners and saved places. */
export default function TenantDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { key: 'agreements', label: t('me.tabs.agreements'), render: () => <AgreementsList /> },
    { key: 'enquiries', label: t('me.tabs.enquiries'), render: () => <EnquiriesPanel /> },
    { key: 'saved', label: t('me.tabs.saved'), render: () => <SavedTab /> },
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
            to="/search"
            className="inline-flex min-h-11 items-center rounded-full bg-purple-500 px-5 font-semibold text-white hover:bg-purple-600"
          >
            {t('me.findPlace')}
          </Link>
        </div>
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
