import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { passwordSchema } from '@nestville/shared';
import { api } from '../lib/api';
import { applyApiError } from '../lib/forms';
import FormError from '../components/FormError';
import AuthCard from '../components/AuthCard';

const schema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, setError, formState } = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    setFormError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setFormError(applyApiError(err, setError));
    }
  });

  return (
    <AuthCard title={t('auth.resetTitle')}>
      {!token ? (
        <p className="text-red-600">{t('auth.invalidLink')}</p>
      ) : done ? (
        <p role="status" className="text-gray-700">
          {t('auth.resetDone')}{' '}
          <Link to="/login" className="font-semibold text-purple-700 hover:underline">
            {t('auth.login')}
          </Link>
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {(['password', 'confirmPassword'] as const).map((name) => (
            <div key={name}>
              <label htmlFor={`rp-${name}`} className="block text-sm font-medium text-gray-700">
                {name === 'password' ? t('auth.newPassword') : t('auth.confirmPassword')}
              </label>
              <input
                id={`rp-${name}`}
                type="password"
                autoComplete="new-password"
                className="mt-1 w-full p-2 border border-gray-300 rounded"
                {...register(name)}
              />
              <FormError message={formState.errors[name]?.message} />
            </div>
          ))}
          <FormError message={formError} />
          <button
            type="submit"
            disabled={formState.isSubmitting}
            className="w-full min-h-[44px] rounded-lg bg-purple-600 py-2 font-semibold text-white hover:bg-purple-700 disabled:opacity-60"
          >
            {t('auth.savePassword')}
          </button>
        </form>
      )}
    </AuthCard>
  );
}
