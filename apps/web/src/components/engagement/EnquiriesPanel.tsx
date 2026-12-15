import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Enquiry } from '@nestville/shared';
import { useAuth } from '../../auth/context';
import { useEnquiries, useEnquiryActions } from '../../hooks/useEngagement';
import { ApiError } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

/** Conversation list + the open thread. Used on the tenant and owner dashboards. */
export default function EnquiriesPanel() {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useEnquiries();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('enquiry');
  const selected = data?.find((e) => e.id === selectedId) ?? null;

  if (isPending) return <p>{t('common.loading')}</p>;
  if (isError)
    return (
      <p role="alert">
        {t('common.loadError')}{' '}
        <button type="button" onClick={() => void refetch()} className="min-h-11 underline">
          {t('common.retry')}
        </button>
      </p>
    );
  if (!data.length)
    return (
      <p className="rounded-2xl bg-white p-8 text-center text-gray-700 shadow">
        {t('enquiry.none')}
      </p>
    );

  const pick = (id: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set('enquiry', id);
        else next.delete('enquiry');
        return next;
      },
      { replace: true },
    );

  return (
    <div className="grid gap-4 md:grid-cols-[18rem_1fr]">
      <ul
        className={`space-y-2 ${selected ? 'hidden md:block' : ''}`}
        role="list"
        aria-label={t('enquiry.threads')}
      >
        {data.map((e) => (
          <li key={e.id}>
            <ThreadButton e={e} active={e.id === selectedId} onClick={() => pick(e.id)} />
          </li>
        ))}
      </ul>
      {selected ? (
        <Thread e={selected} onBack={() => pick(null)} />
      ) : (
        <p className="hidden rounded-2xl bg-white p-8 text-center text-gray-600 shadow md:block">
          {t('enquiry.pick')}
        </p>
      )}
    </div>
  );
}

function ThreadButton({
  e,
  active,
  onClick,
}: {
  e: Enquiry;
  active: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const other = user?.role === 'owner' ? e.tenant.name : e.owner.name;
  const last = e.messages.at(-1);
  const waiting = user?.role === 'owner' ? e.status === 'open' : e.status === 'replied';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`w-full rounded-xl p-3 text-left shadow ${active ? 'bg-purple-100 ring-2 ring-purple-500' : 'bg-white hover:bg-purple-50'}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-semibold text-gray-900">{e.property.title}</span>
        {waiting && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full bg-purple-600"
            aria-label={t('enquiry.new')}
          />
        )}
      </span>
      <span className="block text-sm text-gray-700">{other}</span>
      {last && <span className="block truncate text-sm text-gray-600">{last.text}</span>}
      <span className="mt-1 block text-xs text-gray-500">{t(`enquiry.status.${e.status}`)}</span>
    </button>
  );
}

function Thread({ e, onBack }: { e: Enquiry; onBack: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { reply, setStatus } = useEnquiryActions();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const id = useId();
  const end = useRef<HTMLDivElement>(null);
  const me = user?.role === 'owner' ? 'owner' : 'tenant';

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: 'nearest' });
  }, [e.messages.length]);

  const send = async (ev: FormEvent) => {
    ev.preventDefault();
    setError('');
    if (text.trim().length < 2) return setError(t('enquiry.tooShort'));
    try {
      await reply.mutateAsync({ id: e.id, text: text.trim() });
      setText('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };

  return (
    <section
      className="flex flex-col rounded-2xl bg-white shadow"
      aria-label={t('enquiry.threadAbout', { title: e.property.title })}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="min-h-11 text-sm text-purple-700 underline md:hidden"
          >
            ← {t('enquiry.allThreads')}
          </button>
          <h3 className="font-semibold text-gray-900">
            <Link to={`/property/${e.property.id}`} className="hover:underline">
              {e.property.title}
            </Link>
          </h3>
          <p className="text-sm text-gray-600">
            {me === 'owner' ? e.tenant.name : e.owner.name} · {e.property.locality}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void setStatus.mutateAsync({
              id: e.id,
              status: e.status === 'closed' ? 'open' : 'closed',
            })
          }
          className="min-h-11 rounded-lg border border-gray-300 px-3 text-sm"
        >
          {e.status === 'closed' ? t('enquiry.reopen') : t('enquiry.close')}
        </button>
      </header>
      <ol className="max-h-[28rem] space-y-3 overflow-y-auto p-4" aria-live="polite">
        {e.messages.map((m, i) => (
          <li key={i} className={`flex ${m.fromRole === me ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-2 ${m.fromRole === me ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-900'}`}
            >
              <p className="sr-only">
                {m.fromRole === me
                  ? t('enquiry.you')
                  : m.fromRole === 'owner'
                    ? e.owner.name
                    : e.tenant.name}
                :
              </p>
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <p
                className={`mt-1 text-xs ${m.fromRole === me ? 'text-purple-100' : 'text-gray-600'}`}
              >
                {formatDateTime(m.at)}
              </p>
            </div>
          </li>
        ))}
        <div ref={end} />
      </ol>
      <form onSubmit={(ev) => void send(ev)} className="flex gap-2 border-t p-3" noValidate>
        <label htmlFor={id} className="sr-only">
          {t('enquiry.reply')}
        </label>
        <textarea
          id={id}
          rows={2}
          maxLength={2000}
          value={text}
          onChange={(ev) => setText(ev.target.value)}
          placeholder={t('enquiry.reply')}
          className="min-h-11 flex-1 rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <button
          type="submit"
          disabled={reply.isPending}
          className="min-h-11 self-end rounded-lg bg-purple-600 px-4 font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
        >
          {t('enquiry.sendShort')}
        </button>
      </form>
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
