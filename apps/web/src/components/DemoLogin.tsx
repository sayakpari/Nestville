import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@nestville/shared';
import { dashboardPath, useAuth } from '../auth/context';
import { ApiError } from '../lib/api';
import FormError from './FormError';

const btn =
  'min-h-[44px] flex-1 rounded-lg border-2 border-purple-600 px-3 py-2 text-sm font-semibold text-purple-700 transition hover:bg-purple-600 hover:text-white disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-300';

/** One-click sign-in to the shared demo accounts, for recruiters and curious visitors. */
export default function DemoLogin() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<keyof typeof DEMO_ACCOUNTS | null>(null);
  const [error, setError] = useState('');

  const signIn = async (who: keyof typeof DEMO_ACCOUNTS) => {
    setBusy(who);
    setError('');
    try {
      const user = await login({ email: DEMO_ACCOUNTS[who], password: DEMO_PASSWORD });
      navigate(dashboardPath(user.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.loadError'));
      setBusy(null);
    }
  };

  return (
    <section
      aria-labelledby="demo-login-title"
      className="mx-auto mt-6 w-4/5 border-t border-gray-200 pt-5 text-center"
    >
      <h2 id="demo-login-title" className="text-sm font-semibold text-gray-800">
        {t('auth.demoTitle')}
      </h2>
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          className={btn}
          disabled={busy !== null}
          onClick={() => void signIn('student')}
        >
          {busy === 'student' ? t('common.pleaseWait') : t('auth.demoStudent')}
        </button>
        <button
          type="button"
          className={btn}
          disabled={busy !== null}
          onClick={() => void signIn('owner')}
        >
          {busy === 'owner' ? t('common.pleaseWait') : t('auth.demoOwner')}
        </button>
      </div>
      <p className="mt-2 text-xs text-gray-500">{t('auth.demoHint')}</p>
      <FormError message={error} />
    </section>
  );
}
