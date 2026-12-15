import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';

/** "Report this listing" with a small dialog. Signed-in users only. */
export default function ReportButton({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const id = useId();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (reason.trim().length < 5) return setError(t('report.tooShort'));
    setState('sending');
    try {
      await api(`/properties/${propertyId}/reports`, {
        method: 'POST',
        body: { reason: reason.trim() },
      });
      setState('done');
    } catch (err) {
      setState('idle');
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
    }
  };
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal?.()}
        className="min-h-11 text-sm text-gray-600 underline hover:text-red-700"
      >
        {t('report.open')}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-h`}
        className="w-[min(28rem,92vw)] rounded-2xl p-0 backdrop:bg-black/50"
      >
        <form onSubmit={(e) => void submit(e)} className="space-y-3 p-6" noValidate>
          <h2 id={`${id}-h`} className="text-lg font-bold text-gray-900">
            {t('report.title')}
          </h2>
          {state === 'done' ? (
            <p role="status" className="text-green-800">
              {t('report.thanks')}
            </p>
          ) : (
            <>
              <label htmlFor={id} className="block text-sm text-gray-700">
                {t('report.help')}
              </label>
              <textarea
                id={id}
                rows={4}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-11 rounded-lg px-4 text-gray-700 hover:bg-gray-100"
            >
              {t('common.close')}
            </button>
            {state !== 'done' && (
              <button
                type="submit"
                disabled={state === 'sending'}
                className="min-h-11 rounded-lg bg-red-600 px-4 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {t('report.send')}
              </button>
            )}
          </div>
        </form>
      </dialog>
    </>
  );
}
