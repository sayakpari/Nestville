import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { api } from '../lib/api';

export default function VerifyEmailBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [sent, setSent] = useState(false);
  if (!user || user.emailVerified) return null;
  return (
    <div className="bg-purple-100 px-4 py-2 text-center text-sm text-purple-900">
      {t('auth.verifyBanner')}{' '}
      {sent ? (
        <span className="font-semibold">{t('auth.resent')}</span>
      ) : (
        <button
          type="button"
          className="font-semibold underline underline-offset-2 hover:text-purple-700"
          onClick={() =>
            void api('/auth/resend-verification', { method: 'POST' }).then(() => setSent(true))
          }
        >
          {t('auth.resend')}
        </button>
      )}
    </div>
  );
}
