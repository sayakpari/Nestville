import { useTranslation } from 'react-i18next';
import { METERED_UNITS_PER_MONTH, type CostBreakdown as Breakdown } from '@nestville/shared';
import { formatINR } from '../../lib/format';

/** "Real monthly cost" table: rent + food + electricity (60 units if metered) + extras. */
interface Props {
  cost: Breakdown;
  /** What a zero means for each row ("included" vs "not provided"). */
  context: {
    foodType: string;
    electricity: 'included' | 'metered';
    ratePerUnit?: number;
    inverterBackup: boolean;
    wifi: boolean;
  };
}

export default function CostBreakdown({ cost, context: c }: Props) {
  const { t } = useTranslation();
  const included = t('cost.included');
  const notProvided = t('cost.notProvided');
  const rows: [label: string, amount: number, zero: string, note?: string][] = [
    [t('cost.rent'), cost.rent, '—'],
    [t('cost.food'), cost.food, c.foodType === 'none' ? notProvided : included],
    [
      t('cost.electricity'),
      cost.electricity,
      included,
      c.electricity === 'metered' && c.ratePerUnit
        ? t('cost.electricityNote', { units: METERED_UNITS_PER_MONTH, rate: c.ratePerUnit })
        : undefined,
    ],
    [t('cost.inverter'), cost.inverter, c.inverterBackup ? included : notProvided],
    [t('cost.wifi'), cost.wifi, c.wifi ? included : notProvided],
    [t('cost.maintenance'), cost.maintenance, t('cost.none')],
  ];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{t('cost.title')}</caption>
      <tbody>
        {rows.map(([label, amount, zero, note]) => (
          <tr key={label} className="border-b border-gray-100">
            <th scope="row" className="py-2 text-left font-normal text-gray-700">
              {label}
              {note && <span className="block text-xs text-gray-500">{note}</span>}
            </th>
            <td className="py-2 text-right tabular-nums text-gray-900">
              {amount ? formatINR(amount) : zero}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="pt-3 text-left font-semibold text-gray-900">
            {t('cost.total')}
          </th>
          <td className="pt-3 text-right text-lg font-bold tabular-nums text-purple-700">
            {formatINR(cost.total)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
