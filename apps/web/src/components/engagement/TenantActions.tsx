import { useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { PropertyDetail } from '@nestville/shared';
import { useAgreementActions, useEnquiryActions } from '../../hooks/useEngagement';
import { ApiError } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { AgreementBadge } from './AgreementBadge';

const field =
  'mt-1 block min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500';
const primary =
  'flex min-h-11 w-full items-center justify-center rounded-full bg-purple-600 px-4 font-semibold text-white hover:bg-purple-700 disabled:opacity-60';
const secondary =
  'flex min-h-11 w-full items-center justify-center rounded-full border-2 border-purple-500 px-4 font-semibold text-purple-700 hover:bg-purple-50';

const errorText = (err: unknown, fallback: string) =>
  err instanceof ApiError ? (err.fields[0]?.message ?? err.message) : fallback;

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Tenant actions on a listing: message the owner, and ask for an agreement. */
export default function TenantActions({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <EnquiryForm p={p} />
      {p.viewer.agreementId && p.viewer.agreementStatus ? (
        <div className="rounded-lg bg-purple-50 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2 text-gray-800">
            {t('agreement.yourRequest')} <AgreementBadge status={p.viewer.agreementStatus} />
          </p>
          <Link
            to={`/agreements/${p.viewer.agreementId}`}
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-purple-700 underline"
          >
            {t('agreement.open')}
          </Link>
        </div>
      ) : (
        <RequestForm p={p} />
      )}
    </div>
  );
}

function EnquiryForm({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  const { start } = useEnquiryActions();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const id = useId();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (text.trim().length < 2) return setError(t('enquiry.tooShort'));
    try {
      await start.mutateAsync({ propertyId: p.id, text: text.trim() });
      setText('');
      setSent(true);
    } catch (err) {
      setError(errorText(err, t('common.loadError')));
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <label htmlFor={id} className="block text-sm font-semibold text-gray-900">
        {t('enquiry.askOwner')}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('enquiry.placeholder')}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        className={field}
      />
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
      {sent && (
        <p role="status" className="mt-1 text-sm text-green-800">
          {t('enquiry.sent')}{' '}
          <Link to="/me?tab=enquiries" className="font-semibold underline">
            {t('enquiry.viewThread')}
          </Link>
        </p>
      )}
      <button type="submit" disabled={start.isPending} className={`${secondary} mt-2`}>
        {start.isPending
          ? t('common.pleaseWait')
          : p.viewer.hasEnquiry
            ? t('enquiry.sendAnother')
            : t('enquiry.send')}
      </button>
    </form>
  );
}

function RequestForm({ p }: { p: PropertyDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { request } = useAgreementActions();
  const free = p.occupancy.filter((o) => o.bedsAvailable > 0);
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(free[0]?.sharing ?? 0);
  const [startDate, setStartDate] = useState('');
  const [months, setMonths] = useState(11);
  const [error, setError] = useState('');
  const ids = { sharing: useId(), start: useId(), months: useId() };

  if (!free.length)
    return (
      <p className="rounded-lg bg-gray-100 p-3 text-sm text-gray-700">{t('agreement.noBeds')}</p>
    );
  if (!open)
    return (
      <button type="button" className={primary} onClick={() => setOpen(true)}>
        {t('agreement.request')}
      </button>
    );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!startDate) return setError(t('agreement.pickStart'));
    try {
      const a = await request.mutateAsync({
        propertyId: p.id,
        sharing,
        startDate,
        durationMonths: months,
      });
      void navigate(`/agreements/${a.id}`, { state: { flash: t('agreement.requested') } });
    } catch (err) {
      setError(errorText(err, t('common.loadError')));
    }
  };
  const chosen = free.find((o) => o.sharing === sharing);
  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className="space-y-3 rounded-lg border border-purple-200 p-3"
    >
      <p className="font-semibold text-gray-900">{t('agreement.request')}</p>
      <div>
        <label htmlFor={ids.sharing} className="text-sm font-medium text-gray-800">
          {t('property.sharing')}
        </label>
        <select
          id={ids.sharing}
          value={sharing}
          onChange={(e) => setSharing(Number(e.target.value))}
          className={field}
        >
          {free.map((o) => (
            <option key={o.sharing} value={o.sharing}>
              {t('sharing.n', { count: o.sharing })} – {formatINR(o.rent)} (
              {t('agreement.bedsLeft', { count: o.bedsAvailable })})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={ids.start} className="text-sm font-medium text-gray-800">
          {t('agreement.startDate')}
        </label>
        <input
          id={ids.start}
          type="date"
          min={today()}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={field}
          required
        />
      </div>
      <div>
        <label htmlFor={ids.months} className="text-sm font-medium text-gray-800">
          {t('agreement.duration')}
        </label>
        <select
          id={ids.months}
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          className={field}
        >
          {[1, 3, 6, 11, 12, 24, 36].map((m) => (
            <option key={m} value={m}>
              {t('agreement.months', { count: m })}
            </option>
          ))}
        </select>
      </div>
      {chosen && (
        <p className="text-sm text-gray-700">
          {t('agreement.summary', {
            rent: formatINR(chosen.rent),
            deposit: formatINR(chosen.deposit),
          })}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={request.isPending} className={primary}>
        {request.isPending ? t('common.pleaseWait') : t('agreement.send')}
      </button>
      <p className="text-xs text-gray-600">{t('agreement.requestNote')}</p>
    </form>
  );
}
