import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Agreement } from '@nestville/shared';
import PageLoader from '../components/PageLoader';
import { AgreementBadge } from '../components/engagement/AgreementBadge';
import { useAuth } from '../auth/context';
import { useAgreement, useAgreementActions } from '../hooks/useEngagement';
import { ApiError, downloadFile } from '../lib/api';
import { formatDate, formatDateTime, formatINR } from '../lib/format';

const card = 'rounded-2xl bg-white p-5 shadow sm:p-6';
const field =
  'mt-1 block min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500';
const primary =
  'inline-flex min-h-11 items-center justify-center rounded-full bg-purple-600 px-5 font-semibold text-white hover:bg-purple-700 disabled:opacity-60';
const outline =
  'inline-flex min-h-11 items-center justify-center rounded-full border-2 px-5 font-semibold disabled:opacity-60';

const errText = (err: unknown, t: (k: string) => string) =>
  err instanceof ApiError ? (err.fields[0]?.message ?? err.message) : t('common.loadError');

export default function AgreementPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const { data: a, isPending, isError, error } = useAgreement(id);
  if (isPending) return <PageLoader />;
  if (isError || !a) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-purple-700">
          {error instanceof ApiError && error.status === 404
            ? t('agreement.notFound')
            : t('common.loadError')}
        </h1>
      </div>
    );
  }
  return <AgreementView a={a} />;
}

function AgreementView({ a }: { a: Agreement }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash;
  const [pdfError, setPdfError] = useState('');
  const back =
    user?.role === 'owner'
      ? '/owner?tab=agreements'
      : user?.role === 'admin'
        ? '/admin'
        : '/me?tab=agreements';

  const download = async () => {
    setPdfError('');
    try {
      await downloadFile(`/agreements/${a.id}/pdf`, `nestville-agreement-${a.id}.pdf`);
    } catch (err) {
      setPdfError(errText(err, t));
    }
  };

  return (
    <div className="min-h-screen bg-purple-50/40 pb-16">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6">
        <Link
          to={back}
          className="inline-flex min-h-11 items-center text-sm text-purple-700 underline"
        >
          ← {t('agreement.backToDashboard')}
        </Link>
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-purple-700 sm:text-3xl">
              {t('agreement.title')}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-gray-700">
              <Link to={`/property/${a.property.id}`} className="font-semibold hover:underline">
                {a.property.title}
              </Link>
              <AgreementBadge status={a.status} />
            </p>
          </div>
          {a.can.downloadPdf && (
            <button
              type="button"
              onClick={() => void download()}
              className={`${outline} border-purple-500 text-purple-700 hover:bg-purple-50`}
            >
              {a.status === 'signed' ? t('agreement.downloadPdf') : t('agreement.downloadDraft')}
            </button>
          )}
        </header>
        {flash && (
          <p role="status" className="rounded-lg bg-green-50 p-3 text-green-800">
            {flash}
          </p>
        )}
        {pdfError && (
          <p role="alert" className="text-sm text-red-700">
            {pdfError}
          </p>
        )}

        <Progress a={a} />
        <NextStep a={a} />

        <section className={card} aria-labelledby="parties-h">
          <h2 id="parties-h" className="mb-3 text-xl font-bold text-purple-700">
            {t('agreement.details')}
          </h2>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Item label={t('agreement.owner')}>
              {[a.owner.name, a.owner.phone, a.owner.email].filter(Boolean).join(' · ')}
            </Item>
            <Item label={t('agreement.tenant')}>
              {[a.tenant.name, a.tenant.phone, a.tenant.email].filter(Boolean).join(' · ')}
            </Item>
            <Item label={t('agreement.address')}>
              {a.property.address ?? (
                <>
                  {a.property.locality}, {a.property.city}
                  <span className="block text-sm text-gray-600">
                    {t('agreement.addressAfterApproval')}
                  </span>
                </>
              )}
            </Item>
            <Item label={t('agreement.room')}>{t('sharing.n', { count: a.sharing })}</Item>
            <Item label={t('property.rent')}>
              {formatINR(a.rent)} {t('card.perMonth')}
            </Item>
            <Item label={t('property.deposit')}>{formatINR(a.deposit)}</Item>
            <Item label={t('agreement.startDate')}>{formatDate(a.startDate)}</Item>
            <Item label={t('agreement.duration')}>
              {t('agreement.months', { count: a.durationMonths })}
            </Item>
            <Item label={t('agreement.notice')}>
              {t('agreement.days', { count: a.noticeDays })}
            </Item>
          </dl>
        </section>

        <section className={card} aria-labelledby="terms-h">
          <h2 id="terms-h" className="mb-3 text-xl font-bold text-purple-700">
            {t('agreement.terms')}
          </h2>
          {a.status === 'requested' && (
            <p className="mb-3 text-sm text-gray-600">{t('agreement.termsDraft')}</p>
          )}
          <ol className="list-decimal space-y-1.5 pl-5 text-gray-800">
            {a.terms.map((term, i) => (
              <li key={i}>{term}</li>
            ))}
          </ol>
        </section>

        <section className={card} aria-labelledby="sig-h">
          <h2 id="sig-h" className="mb-3 text-xl font-bold text-purple-700">
            {t('agreement.signatures')}
          </h2>
          <ul className="space-y-3" role="list">
            {(
              [
                [t('agreement.tenant'), a.tenantSignature],
                [t('agreement.owner'), a.ownerSignature],
              ] as const
            ).map(([who, s]) => (
              <li key={who}>
                <span className="font-semibold">{who}: </span>
                {s ? (
                  <>
                    {t('agreement.signedAs', { name: s.name, at: formatDateTime(s.at) })}
                    <span className="block break-all font-mono text-xs text-gray-500">
                      SHA-256 {s.hash}
                    </span>
                  </>
                ) : (
                  <span className="text-gray-600">{t('agreement.notSigned')}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <p className="rounded-xl border border-purple-200 bg-purple-50 p-4 text-center text-sm font-semibold text-purple-800">
          {t('agreement.disclaimer')}
        </p>
      </div>
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-gray-600">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </div>
  );
}

function Progress({ a }: { a: Agreement }) {
  const { t } = useTranslation();
  if (a.status === 'rejected' || a.status === 'cancelled') {
    return (
      <p role="status" className="rounded-xl bg-gray-100 p-4 text-gray-800">
        {a.status === 'rejected'
          ? a.rejectionReason
            ? t('agreement.rejectedWhy', { reason: a.rejectionReason })
            : t('agreement.rejectedNoReason')
          : t('agreement.cancelledBy', { who: t(`agreement.${a.cancelledBy ?? 'tenant'}`) })}
      </p>
    );
  }
  const steps = [
    { key: 'requested', done: true },
    { key: 'approved', done: a.status === 'approved' || a.status === 'signed' },
    { key: 'tenantSigned', done: Boolean(a.tenantSignature) },
    { key: 'ownerSigned', done: Boolean(a.ownerSignature) },
  ];
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={t('agreement.progress')}>
      {steps.map((s, i) => (
        <li
          key={s.key}
          className={`rounded-xl p-3 text-sm ${s.done ? 'bg-purple-600 text-white' : 'bg-white text-gray-700 shadow'}`}
        >
          <span className="font-semibold">{i + 1}. </span>
          {t(`agreement.steps.${s.key}`)}
          <span className="sr-only">
            {s.done ? ` (${t('agreement.done')})` : ` (${t('agreement.pending')})`}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The action the viewer can take now. */
function NextStep({ a }: { a: Agreement }) {
  const { t } = useTranslation();
  const { approve, reject, cancel, sign } = useAgreementActions();
  const [mode, setMode] = useState<'none' | 'reject'>('none');
  const [extra, setExtra] = useState('');
  const [notice, setNotice] = useState(a.noticeDays);
  const [reason, setReason] = useState('');
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const ids = { extra: useId(), notice: useId(), reason: useId(), name: useId(), agree: useId() };
  const busy = approve.isPending || reject.isPending || cancel.isPending || sign.isPending;

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errText(err, t));
    }
  };

  const waiting =
    a.status === 'approved' && !a.can.sign
      ? { cls: 'bg-blue-50 text-blue-900', text: t('agreement.waitingOther') }
      : a.status === 'requested' && !a.can.approve
        ? { cls: 'bg-yellow-50 text-yellow-900', text: t('agreement.waitingOwner') }
        : null;

  if (!a.can.approve && !a.can.sign) {
    if (!waiting && !a.can.cancel) return null;
    return (
      <div className={`rounded-xl p-4 ${waiting?.cls ?? 'bg-white shadow'}`}>
        {waiting && <p role="status">{waiting.text}</p>}
        {a.can.cancel && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('agreement.confirmCancel')))
                void run(() => cancel.mutateAsync(a.id));
            }}
            className="mt-2 min-h-11 text-sm font-medium text-red-700 underline"
          >
            {a.status === 'requested' ? t('agreement.withdraw') : t('agreement.cancel')}
          </button>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <section className={`${card} border-2 border-purple-200`} aria-labelledby="next-h">
      <h2 id="next-h" className="mb-3 text-xl font-bold text-purple-700">
        {a.can.approve
          ? t('agreement.reviewTitle')
          : a.can.sign
            ? t('agreement.signTitle')
            : t('agreement.yourOptions')}
      </h2>

      {a.can.approve && mode === 'none' && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(() =>
              approve.mutateAsync({
                id: a.id,
                noticeDays: notice,
                extraTerms: extra
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean),
              }),
            );
          }}
          className="space-y-3"
        >
          <p className="text-gray-700">{t('agreement.approveHelp')}</p>
          <div>
            <label htmlFor={ids.extra} className="text-sm font-medium text-gray-800">
              {t('agreement.extraTerms')} ({t('common.optional')})
            </label>
            <textarea
              id={ids.extra}
              rows={3}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              className={field}
              placeholder={t('agreement.extraPlaceholder')}
            />
          </div>
          <div className="max-w-xs">
            <label htmlFor={ids.notice} className="text-sm font-medium text-gray-800">
              {t('agreement.notice')}
            </label>
            <select
              id={ids.notice}
              value={notice}
              onChange={(e) => setNotice(Number(e.target.value))}
              className={field}
            >
              {[7, 15, 30, 60, 90].map((d) => (
                <option key={d} value={d}>
                  {t('agreement.days', { count: d })}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className={primary}>
              {t('agreement.approve')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode('reject')}
              className={`${outline} border-red-400 text-red-700 hover:bg-red-50`}
            >
              {t('agreement.decline')}
            </button>
          </div>
        </form>
      )}

      {a.can.reject && mode === 'reject' && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(() => reject.mutateAsync({ id: a.id, reason: reason.trim() }));
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor={ids.reason} className="text-sm font-medium text-gray-800">
              {t('agreement.reason')} ({t('common.optional')})
            </label>
            <textarea
              id={ids.reason}
              rows={2}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={field}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className={`${primary} bg-red-600 hover:bg-red-700`}
            >
              {t('agreement.confirmDecline')}
            </button>
            <button
              type="button"
              onClick={() => setMode('none')}
              className={`${outline} border-gray-300 text-gray-800`}
            >
              {t('common.back')}
            </button>
          </div>
        </form>
      )}

      {a.can.sign && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!agree) return setError(t('agreement.tickBox'));
            void run(() => sign.mutateAsync({ id: a.id, fullName: name }));
          }}
          className="space-y-3"
          noValidate
        >
          <p className="text-gray-700">{t('agreement.signHelp')}</p>
          <div className="max-w-md">
            <label htmlFor={ids.name} className="text-sm font-medium text-gray-800">
              {t('agreement.typeName')}
            </label>
            <input
              id={ids.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              className={`${field} font-serif text-lg italic`}
            />
          </div>
          <label htmlFor={ids.agree} className="flex min-h-11 items-start gap-3 text-gray-800">
            <input
              id={ids.agree}
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
              className="mt-1 h-5 w-5 accent-purple-600"
            />
            <span>{t('agreement.agreeLabel')}</span>
          </label>
          <button type="submit" disabled={busy} className={primary}>
            {sign.isPending ? t('common.pleaseWait') : t('agreement.sign')}
          </button>
        </form>
      )}

      {a.can.cancel && mode === 'none' && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm(t('agreement.confirmCancel')))
              void run(() => cancel.mutateAsync(a.id));
          }}
          className="mt-4 min-h-11 text-sm font-medium text-red-700 underline"
        >
          {a.status === 'requested' && !a.can.approve
            ? t('agreement.withdraw')
            : t('agreement.cancel')}
        </button>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
