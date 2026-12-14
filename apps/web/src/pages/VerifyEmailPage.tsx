import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PublicUser } from '@nestville/shared';
import { api } from '../lib/api';
import { useAuth } from '../auth/context';
import AuthCard from '../components/AuthCard';
import PageLoader from '../components/PageLoader';

export default function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, setUser } = useAuth();
  const q = useQuery({
    queryKey: ['verify-email', token],
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const res = await api<{ user: PublicUser }>('/auth/verify-email', { query: { token } });
      if (user && user.id === res.user.id) setUser({ ...user, emailVerified: true });
      return res;
    },
  });
  return (
    <AuthCard title={t('auth.verifyTitle')}>
      {!token || q.isError ? (
        <p className="text-red-600" role="alert">
          {q.error?.message ?? t('auth.invalidLink')}
        </p>
      ) : q.isPending ? (
        <PageLoader />
      ) : (
        <p role="status" className="text-gray-700">
          ✓ {t('auth.verified')}
        </p>
      )}
      <Link to="/" className="mt-6 inline-block text-sm text-purple-700 hover:underline">
        {t('notFound.back')}
      </Link>
    </AuthCard>
  );
}
