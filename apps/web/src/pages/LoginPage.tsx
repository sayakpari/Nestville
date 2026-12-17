import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { loginSchema, OCCUPATIONS, signUpFormSchema, type Role } from '@nestville/shared';
import { dashboardPath, useAuth } from '../auth/context';
import { applyApiError } from '../lib/forms';
import FormError from '../components/FormError';
import InstitutionAutocomplete from '../components/InstitutionAutocomplete';
import DemoLogin from '../components/DemoLogin';

// Ported from legacy-frontend/src/components/Login.jsx: purple page, white card, Login | SignUp
// tabs and the same input/button classes – now wired to the API with validation.

const input =
  'w-4/5 p-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500';
const submit =
  'w-4/5 min-h-[44px] py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition duration-300 disabled:opacity-60 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-300';
const tab = (active: boolean, side: 'l' | 'r') =>
  `w-1/2 min-h-[44px] py-2 text-center ${active ? 'bg-purple-700 text-white' : 'bg-gray-100'} ${
    side === 'l' ? 'rounded-tl-lg hover:bg-purple-600' : 'rounded-tr-lg hover:bg-purple-900'
  } hover:text-purple-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 transition duration-300`;

type LoginValues = z.input<typeof loginSchema>;
type SignUpValues = z.input<typeof signUpFormSchema>;

function useAfterAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  return (role: Role) =>
    navigate(from ?? (role === 'tenant' ? '/' : dashboardPath(role)), { replace: true });
}

function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const { t } = useTranslation();
  const { login } = useAuth();
  const done = useAfterAuth();
  const [formError, setFormError] = useState('');
  const { register, handleSubmit, setError, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    try {
      const user = await login(loginSchema.parse(values));
      done(user.role);
    } catch (err) {
      setFormError(applyApiError(err, setError));
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col items-center"
      aria-label={t('auth.login')}
    >
      <div className="w-full flex flex-col items-center mb-4">
        <label htmlFor="login-email" className="sr-only">
          {t('auth.email')}
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder={t('auth.email')}
          className={input}
          aria-invalid={!!errors.email}
          {...register('email')}
        />
        <FormError message={errors.email?.message} />
      </div>
      <div className="w-full flex flex-col items-center mb-4">
        <label htmlFor="login-password" className="sr-only">
          {t('auth.password')}
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder={t('auth.password')}
          className={input}
          aria-invalid={!!errors.password}
          {...register('password')}
        />
        <FormError message={errors.password?.message} />
      </div>
      <Link to="/forgot-password" className="text-purple-600 mb-4 text-sm hover:underline">
        {t('auth.forgot')}
      </Link>
      <FormError message={formError} />
      <button type="submit" className={submit} disabled={isSubmitting}>
        {isSubmitting ? t('common.pleaseWait') : t('auth.login')}
      </button>
      <p className="text-center mt-4 text-sm">
        {t('auth.notMember')}{' '}
        <button type="button" className="text-purple-600 hover:underline" onClick={onSwitch}>
          {t('auth.signUpNow')}
        </button>
      </p>
      <DemoLogin />
    </form>
  );
}

function SignUpForm({ initialRole }: { initialRole: 'tenant' | 'owner' }) {
  const { t } = useTranslation();
  const { register: signUp } = useAuth();
  const done = useAfterAuth();
  const [formError, setFormError] = useState('');
  const [showMore, setShowMore] = useState(false);
  const { register, handleSubmit, setError, control, setValue, formState } = useForm<SignUpValues>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: { role: initialRole, tenantProfile: { occupation: 'student' } },
  });
  const { errors, isSubmitting } = formState;
  const role = useWatch({ control, name: 'role' });

  const onSubmit = handleSubmit(async (values) => {
    setFormError('');
    try {
      const { confirmPassword: _c, ...data } = signUpFormSchema.parse(values);
      if (data.role === 'owner') delete data.tenantProfile;
      const user = await signUp(data);
      done(user.role);
    } catch (err) {
      setFormError(applyApiError(err, setError));
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col items-center"
      aria-label={t('auth.signUp')}
    >
      <fieldset className="w-4/5 mb-4">
        <legend className="text-sm font-medium text-gray-700 mb-2">{t('auth.iAm')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['tenant', 'owner'] as const).map((r) => (
            <label
              key={r}
              className={`cursor-pointer rounded-lg border p-2 text-center text-sm min-h-[44px] flex items-center justify-center ${
                role === r
                  ? 'border-purple-600 bg-purple-50 ring-2 ring-purple-200 font-semibold text-purple-800'
                  : 'border-gray-300'
              } focus-within:ring-2 focus-within:ring-purple-500`}
            >
              <input type="radio" value={r} className="sr-only" {...register('role')} />
              {t(`auth.role.${r}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {role === 'owner' && (
        <div className="w-4/5 mb-4">
          <h2 className="text-lg font-bold text-gray-900">{t('auth.partnerTitle')}</h2>
          <p className="text-xs text-gray-600">{t('auth.partnerSubtitle')}</p>
        </div>
      )}
      {(
        [
          ['name', 'text', 'name', t('auth.name')],
          ['email', 'email', 'email', t('auth.email')],
          ['password', 'password', 'new-password', t('auth.enterPassword')],
          ['confirmPassword', 'password', 'new-password', t('auth.confirmPassword')],
        ] as const
      ).map(([name, type, auto, label]) => (
        <div key={name} className="w-full flex flex-col items-center mb-4">
          <label htmlFor={`su-${name}`} className="sr-only">
            {label}
          </label>
          <input
            id={`su-${name}`}
            type={type}
            autoComplete={auto}
            placeholder={label}
            className={input}
            aria-invalid={!!errors[name]}
            {...register(name)}
          />
          <FormError message={errors[name]?.message} />
        </div>
      ))}

      {role === 'tenant' && (
        <div className="w-4/5 mb-4">
          <button
            type="button"
            className="text-sm text-purple-700 hover:underline"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
          >
            {showMore ? '−' : '+'} {t('auth.moreAboutYou')}
          </button>
          {showMore && (
            <div className="mt-3 space-y-3">
              <label className="block text-sm text-gray-700">
                {t('auth.occupation')}
                <select
                  className="mt-1 w-full p-2 border border-gray-300 rounded"
                  {...register('tenantProfile.occupation')}
                >
                  {OCCUPATIONS.map((o) => (
                    <option key={o} value={o}>
                      {t(`occupation.${o}`)}
                    </option>
                  ))}
                </select>
              </label>
              <InstitutionAutocomplete
                label={t('auth.collegeOrOffice')}
                inputClassName="mt-1 w-full p-2 border border-gray-300 rounded"
                onSelect={(inst, text) => {
                  setValue('tenantProfile.institutionId', inst?.id);
                  setValue('tenantProfile.organisationName', inst ? inst.name : text);
                }}
              />
              <label className="block text-sm text-gray-700">
                {t('auth.budget')}
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={500}
                  placeholder="6000"
                  className="mt-1 w-full p-2 border border-gray-300 rounded"
                  {...register('tenantProfile.budgetMax')}
                />
              </label>
            </div>
          )}
        </div>
      )}

      <FormError message={formError} />
      <button type="submit" className={submit} disabled={isSubmitting}>
        {isSubmitting
          ? t('common.pleaseWait')
          : role === 'owner'
            ? t('auth.continue')
            : t('auth.signUp')}
      </button>
    </form>
  );
}

export default function LoginPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const isLogin = params.get('mode') !== 'signup';
  const initialRole = params.get('role') === 'owner' ? 'owner' : 'tenant';
  const setMode = (login: boolean) =>
    setParams(
      (p) => {
        if (login) p.delete('mode');
        else p.set('mode', 'signup');
        return p;
      },
      { replace: true },
    );

  return (
    <div className="flex justify-center items-center min-h-screen bg-purple-800 px-4 py-10">
      <div className="bg-white p-6 sm:p-8 rounded-lg shadow-lg w-full max-w-sm">
        <h1 className="sr-only">{isLogin ? t('auth.login') : t('auth.signUp')}</h1>
        <div className="flex justify-between mb-6" role="tablist" aria-label={t('auth.tabs')}>
          <button
            type="button"
            role="tab"
            aria-selected={isLogin}
            className={tab(isLogin, 'l')}
            onClick={() => setMode(true)}
          >
            {t('auth.login')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLogin}
            className={tab(!isLogin, 'r')}
            onClick={() => setMode(false)}
          >
            {t('auth.signUpTab')}
          </button>
        </div>
        {isLogin ? (
          <LoginForm onSwitch={() => setMode(false)} />
        ) : (
          <SignUpForm initialRole={initialRole} />
        )}
      </div>
    </div>
  );
}
