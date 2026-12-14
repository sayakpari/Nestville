import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { onSlowRequests } from '../lib/api';

/** Free hosting sleeps when idle; the first request can take up to a minute. Say so. */
export default function WakingServerBanner() {
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlowRequests(setSlow), []);
  if (!slow) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-purple-800 px-5 py-3 text-sm font-medium text-white shadow-lg"
    >
      <span
        className="mr-2 inline-block h-3 w-3 animate-pulse rounded-full bg-purple-300 align-middle"
        aria-hidden="true"
      />
      {t('common.waking')}
    </div>
  );
}
