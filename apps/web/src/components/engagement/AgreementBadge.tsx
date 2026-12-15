import { useTranslation } from 'react-i18next';
import type { AgreementStatus } from '@nestville/shared';

const STYLE: Record<AgreementStatus, string> = {
  requested: 'bg-yellow-100 text-yellow-900',
  approved: 'bg-blue-100 text-blue-900',
  signed: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  cancelled: 'bg-gray-200 text-gray-800',
};

export function AgreementBadge({ status }: { status: AgreementStatus }) {
  const { t } = useTranslation();
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STYLE[status]}`}>
      {t(`agreement.status.${status}`)}
    </span>
  );
}
