import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PROPERTY_TYPES } from '@nestville/shared';
import type { SearchState } from '../../lib/searchParams';

interface Props {
  value: SearchState;
  onChange: (next: SearchState) => void;
  /** Distance only makes sense when searching around a place. */
  hasOrigin: boolean;
}

const DISTANCES = ['1', '2', '3', '5', '10', '20'];
const MUST_HAVES = [
  { key: 'femaleCaretaker', group: 'security' },
  { key: 'cctv', group: 'security' },
  { key: 'guard', group: 'security' },
  { key: 'biometricEntry', group: 'security' },
  { key: 'ac', group: 'amenities' },
  { key: 'wifi', group: 'amenities' },
] as const;
/** "Gate closes at 10:30 pm or later" */
export const LATE_CLOSING = '22:30';

const legend = 'mb-2 text-sm font-semibold text-gray-900';
const select =
  'min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500';

/** Number input that only commits on blur or Enter (no search on every keystroke). */
function MoneyField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string | undefined;
  onCommit: (v: string | undefined) => void;
}) {
  const id = useId();
  const [text, setText] = useState(value ?? '');
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setText(value ?? '');
  }
  const commit = () => {
    const n = text.replace(/[^\d]/g, '');
    if ((n || undefined) !== value) onCommit(n || undefined);
  };
  return (
    <div className="flex-1">
      <label htmlFor={id} className="mb-1 block text-xs text-gray-600">
        {label}
      </label>
      <div className="relative">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500"
          aria-hidden
        >
          ₹
        </span>
        <input
          id={id}
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className={`${select} pl-7`}
          maxLength={6}
        />
      </div>
    </div>
  );
}

export default function FilterPanel({ value, onChange, hasOrigin }: Props) {
  const { t } = useTranslation();
  const ids = {
    type: useId(),
    gender: useId(),
    distance: useId(),
    sharing: useId(),
    food: useId(),
  };
  const set = (patch: Partial<SearchState>) => onChange({ ...value, ...patch, page: undefined });
  const toggle = (group: 'security' | 'amenities', key: string) => {
    const list = value[group];
    set({ [group]: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] });
  };

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor={ids.type} className={legend}>
          {t('filters.type')}
        </label>
        <select
          id={ids.type}
          className={select}
          value={value.type ?? ''}
          onChange={(e) => set({ type: e.target.value || undefined })}
        >
          <option value="">{t('filters.anyType')}</option>
          {PROPERTY_TYPES.map((ty) => (
            <option key={ty} value={ty}>
              {t(`type.${ty}`)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={ids.gender} className={legend}>
          {t('filters.gender')}
        </label>
        <select
          id={ids.gender}
          className={select}
          value={value.gender ?? ''}
          onChange={(e) => set({ gender: e.target.value || undefined })}
        >
          <option value="">{t('filters.anyone')}</option>
          <option value="female">{t('filters.forGirls')}</option>
          <option value="male">{t('filters.forBoys')}</option>
        </select>
      </div>

      <fieldset>
        <legend className={legend}>{t('filters.budget')}</legend>
        <MoneyField
          label={t('filters.budgetMax')}
          value={value.budgetMax}
          onCommit={(v) => set({ budgetMax: v })}
        />
        <p className="mt-1 text-xs text-gray-500">{t('filters.budgetHint')}</p>
      </fieldset>

      <fieldset>
        <legend className={legend}>{t('filters.rent')}</legend>
        <div className="flex gap-3">
          <MoneyField
            label={t('filters.min')}
            value={value.minRent}
            onCommit={(v) => set({ minRent: v })}
          />
          <MoneyField
            label={t('filters.max')}
            value={value.maxRent}
            onCommit={(v) => set({ maxRent: v })}
          />
        </div>
      </fieldset>

      {hasOrigin && (
        <div>
          <label htmlFor={ids.distance} className={legend}>
            {t('filters.distance')}
          </label>
          <select
            id={ids.distance}
            className={select}
            value={value.maxDistanceKm ?? '5'}
            onChange={(e) =>
              set({ maxDistanceKm: e.target.value === '5' ? undefined : e.target.value })
            }
          >
            {DISTANCES.map((d) => (
              <option key={d} value={d}>
                {t('filters.withinKm', { km: d })}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor={ids.sharing} className={legend}>
          {t('filters.sharing')}
        </label>
        <select
          id={ids.sharing}
          className={select}
          value={value.sharing ?? ''}
          onChange={(e) => set({ sharing: e.target.value || undefined })}
        >
          <option value="">{t('filters.anySharing')}</option>
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {t('sharing.n', { count: n })}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={ids.food} className={legend}>
          {t('filters.food')}
        </label>
        <select
          id={ids.food}
          className={select}
          value={value.food ?? 'any'}
          onChange={(e) => set({ food: e.target.value === 'any' ? undefined : e.target.value })}
        >
          <option value="any">{t('filters.foodAny')}</option>
          <option value="any-food">{t('filters.foodIncluded')}</option>
          <option value="veg">{t('filters.foodVeg')}</option>
        </select>
      </div>

      <fieldset>
        <legend className={legend}>{t('filters.mustHaves')}</legend>
        <div className="space-y-1">
          {MUST_HAVES.map(({ key, group }) => (
            <label
              key={key}
              className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-800"
            >
              <input
                type="checkbox"
                checked={value[group].includes(key)}
                onChange={() => toggle(group, key)}
                className="h-5 w-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
              />
              {t(group === 'security' ? `security.${key}` : `amenity.${key}`)}
            </label>
          ))}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={value.closingAfter === LATE_CLOSING}
              onChange={(e) => set({ closingAfter: e.target.checked ? LATE_CLOSING : undefined })}
              className="h-5 w-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            {t('filters.lateClosing')}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={Boolean(value.verifiedOnly)}
              onChange={(e) => set({ verifiedOnly: e.target.checked || undefined })}
              className="h-5 w-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            {t('filters.verifiedOnly')}
          </label>
        </div>
      </fieldset>
    </div>
  );
}
