import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/context';
import { useAgreements } from '../../hooks/useEngagement';
import { formatDate, formatINR } from '../../lib/format';
import { AgreementBadge } from './AgreementBadge';

/** Agreement requests and signed agreements, newest first. */
export default function AgreementsList() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data, isPending, isError } = useAgreements();
  if (isPending) return <p>{t('common.loading')}</p>;
  if (isError) return <p role="alert">{t('common.loadError')}</p>;
  if (!data.length)
    return (
      <p className="rounded-2xl bg-white p-8 text-center text-gray-700 shadow">
        {t('agreement.none')}
      </p>
    );
  return (
    <ul className="space-y-3" role="list">
      {data.map((a) => {
        const needsMe = a.can.approve || a.can.sign;
        return (
          <li
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-gray-900">{a.property.title}</span>
                <AgreementBadge status={a.status} />
                {needsMe && (
                  <span className="rounded-full bg-purple-600 px-2 py-0.5 text-xs font-semibold text-white">
                    {t('agreement.yourTurn')}
                  </span>
                )}
              </p>
              <p className="text-sm text-gray-600">
                {user?.role === 'owner' ? a.tenant.name : a.owner.name} ·{' '}
                {t('sharing.n', { count: a.sharing })} · {formatINR(a.rent)} {t('card.perMonth')} ·{' '}
                {t('agreement.from', { date: formatDate(a.startDate) })}
              </p>
            </div>
            <Link
              to={`/agreements/${a.id}`}
              className="inline-flex min-h-11 items-center rounded-lg border border-purple-500 px-4 text-sm font-semibold text-purple-700 hover:bg-purple-50"
            >
              {needsMe
                ? a.can.approve
                  ? t('agreement.review')
                  : t('agreement.signNow')
                : t('agreement.open')}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
