import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';

/** Reminds visitors on a shared demo account that what they add is public and gets reset. */
export default function DemoBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();
  if (!user?.isDemo) return null;
  return (
    <div role="note" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
      {t('auth.demoBanner')}
    </div>
  );
}
