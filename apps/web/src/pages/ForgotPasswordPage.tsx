import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { forgotPasswordSchema } from '@nestville/shared';
import { api } from '../lib/api';
import { applyApiError } from '../lib/forms';
import FormError from '../components/FormError';
import AuthCard from '../components/AuthCard';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, setError, formState } = useForm<
    z.input<typeof forgotPasswordSchema>
  >({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: values });
      setSent(true);
    } catch (err) {
      setFormError(applyApiError(err, setError));
    }
  });

  return (
    <AuthCard title={t('auth.forgotTitle')}>
      {sent ? (
        <p role="status" className="text-gray-700">
          {t('auth.forgotSent')}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <p className="text-sm text-gray-600">{t('auth.forgotHelp')}</p>
          <div>
            <label htmlFor="fp-email" className="block text-sm font-medium text-gray-700">
              {t('auth.email')}
            </label>
            <input
              id="fp-email"
              type="email"
              autoComplete="email"
              className="mt-1 w-full p-2 border border-gray-300 rounded"
              {...register('email')}
            />
            <FormError message={formState.errors.email?.message} />
          </div>
          <FormError message={formError} />
          <button
            type="submit"
            disabled={formState.isSubmitting}
            className="w-full min-h-[44px] rounded-lg bg-purple-600 py-2 font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
          >
            {t('auth.sendLink')}
          </button>
        </form>
      )}
      <Link to="/login" className="mt-6 inline-block text-sm text-purple-700 hover:underline">
        ← {t('auth.backToLogin')}
      </Link>
    </AuthCard>
  );
}
