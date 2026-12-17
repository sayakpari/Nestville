import { Suspense, lazy, useCallback, useEffect, useId } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FaHome } from 'react-icons/fa';
import {
  AMENITIES,
  CITY_STATES,
  HIGHLIGHTS,
  NEARBY_KINDS,
  costBreakdown,
  haversineKm,
  type Institution,
} from '@nestville/shared';
import CostBreakdown from '../../components/property/CostBreakdown';
import FormError from '../../components/FormError';
import { useInstitutions } from '../../hooks/useInstitutions';
import mess from '../../assets/listing/mess.jpg';
import pg from '../../assets/listing/pg.jpg';
import flat from '../../assets/listing/flat.jpg';
import PhotoManager from './PhotoManager';
import { CheckField, ChipGroup, ChoiceCards, NumberField, StepHeading, TextField } from './fields';
import { inputCls, labelCls, useFieldError } from './fieldUtils';
import { toPayload, type WizardMedia, type WizardValues } from './model';

const LocationPicker = lazy(() => import('./LocationPicker'));

const typeIcon = (src?: string) =>
  src ? (
    <img src={src} alt="" className="h-16 w-20 object-contain" />
  ) : (
    <FaHome className="h-14 w-14" aria-hidden />
  );

export function Step1() {
  const { t } = useTranslation();
  return (
    <>
      <StepHeading title={t('wizard.step1.title')} intro={t('wizard.step1.intro')} />
      <ChoiceCards
        name="type"
        legend={t('wizard.step1.type')}
        columns={4}
        options={[
          { value: 'mess', label: t('listProperty.types.mess'), icon: typeIcon(mess) },
          { value: 'pg', label: t('listProperty.types.pg'), icon: typeIcon(pg) },
          { value: 'flat', label: t('listProperty.types.flat'), icon: typeIcon(flat) },
          { value: 'other', label: t('listProperty.types.other'), icon: typeIcon() },
        ]}
      />
      <ChoiceCards
        name="space"
        legend={t('wizard.step1.space')}
        options={(['entire', 'room', 'shared'] as const).map((v) => ({
          value: v,
          label: t(`space.${v}`),
          hint: t(`wizard.step1.spaceHint.${v}`),
        }))}
      />
      <ChoiceCards
        name="gender"
        legend={t('wizard.step1.gender')}
        options={(['female', 'male', 'any'] as const).map((v) => ({
          value: v,
          label: t(`wizard.step1.genders.${v}`),
        }))}
      />
    </>
  );
}

export function Step2({
  propertyId,
  media,
  onMedia,
  photoError,
}: {
  propertyId: string;
  media: WizardMedia;
  onMedia: (m: WizardMedia) => void;
  photoError?: string;
}) {
  const { t } = useTranslation();
  return (
    <>
      <StepHeading title={t('wizard.step2.title')} intro={t('wizard.step2.intro')} />
      <PhotoManager propertyId={propertyId} media={media} onChange={onMedia} error={photoError} />
      <div className="mt-6 space-y-5">
        <TextField
          name="videoUrl"
          label={`${t('wizard.step2.video')} (${t('common.optional')})`}
          hint={t('wizard.step2.videoHint')}
          type="url"
          placeholder="https://www.youtube.com/watch?v=…"
        />
        <TextField
          name="title"
          label={t('wizard.step2.titleLabel')}
          hint={t('wizard.step2.titleHint')}
          maxLength={100}
        />
        <TextField
          name="description"
          label={t('wizard.step2.description')}
          hint={t('wizard.step2.descriptionHint')}
          multiline
          maxLength={3000}
        />
      </div>
    </>
  );
}

export function Step3() {
  const { t } = useTranslation();
  const { register, control } = useFormContext<WizardValues>();
  const noCurfew = useWatch({ control, name: 'rules.noCurfew' });
  const visitorsId = useId();
  return (
    <>
      <StepHeading title={t('wizard.step3.title')} intro={t('wizard.step3.intro')} />
      <ChipGroup
        name="highlights"
        legend={t('wizard.step3.highlights')}
        hint={t('wizard.step3.highlightsHint')}
        max={2}
        options={HIGHLIGHTS.map((h) => ({ value: h, label: t(`highlight.${h}`) }))}
      />
      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-gray-900">{t('property.rulesTitle')}</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <TextField
              name="rules.closingTime"
              label={t('rules.closing')}
              type="time"
              disabled={noCurfew}
            />
            <CheckField name="rules.noCurfew" label={t('rules.noCurfew')} />
          </div>
          <div>
            <label htmlFor={visitorsId} className={labelCls}>
              {t('rules.visitorsLabel')}
            </label>
            <select id={visitorsId} className={inputCls} {...register('rules.visitors')}>
              {(['none', 'daytime', 'family-only', 'any'] as const).map((v) => (
                <option key={v} value={v}>
                  {t(`rules.visitors.${v}`)}
                </option>
              ))}
            </select>
          </div>
          <CheckField name="rules.overnightGuests" label={t('wizard.step3.overnight')} />
          <CheckField name="rules.smoking" label={t('wizard.step3.smoking')} />
          <CheckField name="rules.alcohol" label={t('wizard.step3.alcohol')} />
          <TextField
            name="rules.quietHours"
            label={`${t('rules.quietHours')} (${t('common.optional')})`}
            placeholder="22:30 – 06:30"
            maxLength={40}
          />
          <TextField
            className="sm:col-span-2"
            name="rules.otherRulesText"
            label={`${t('wizard.step3.otherRules')} (${t('common.optional')})`}
            hint={t('wizard.step3.otherRulesHint')}
            multiline
          />
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-gray-900">{t('property.safety')}</legend>
        <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
          {(
            [
              'cctv',
              'guard',
              'gatedEntry',
              'biometricEntry',
              'femaleCaretaker',
              'fireExit',
            ] as const
          ).map((k) => (
            <CheckField key={k} name={`security.${k}`} label={t(`security.${k}`)} />
          ))}
        </div>
        <TextField
          className="mt-3"
          name="security.emergencyContact"
          label={`${t('wizard.step3.emergency')} (${t('common.optional')})`}
          hint={t('wizard.step3.emergencyHint')}
          maxLength={40}
        />
      </fieldset>
    </>
  );
}

function nearestInstitution(list: Institution[], p: { lat: number; lng: number }) {
  let best: Institution | null = null;
  let bestKm = Infinity;
  for (const i of list) {
    const km = haversineKm(p, i.location);
    if (km < bestKm) [best, bestKm] = [i, km];
  }
  return best ? { inst: best, km: bestKm } : null;
}

export function Step4() {
  const { t } = useTranslation();
  const { control, setValue, register } = useFormContext<WizardValues>();
  const { data: institutions = [] } = useInstitutions();
  const location = useWatch({ control, name: 'location' });
  const instId = useWatch({ control, name: 'nearestInstitutionId' });
  const college = institutions.find((i) => i.id === instId) ?? null;
  const locationError = useFieldError('location');
  const selectId = useId();

  const onPin = useCallback(
    (v: { lat: number; lng: number }) => setValue('location', v, { shouldDirty: true }),
    [setValue],
  );

  // Suggest the nearest college once a pin is placed, if none is chosen yet.
  useEffect(() => {
    if (!location || !institutions.length || instId) return;
    const n = nearestInstitution(institutions, location);
    if (n) setValue('nearestInstitutionId', n.inst.id, { shouldDirty: true });
  }, [location, institutions, instId, setValue]);

  // When the owner picks a college, fill city and state from it unless they typed their own
  // city, so an owner in Hyderabad doesn't have to overwrite the "Kolkata, West Bengal" default.
  const city = useWatch({ control, name: 'address.city' });
  const onCollegeChange = (id: string) => {
    const picked = institutions.find((i) => i.id === id);
    if (!picked || picked.city === city) return;
    if (city && !(city in CITY_STATES)) return;
    setValue('address.city', picked.city, { shouldDirty: true });
    const state = CITY_STATES[picked.city];
    if (state) setValue('address.state', state, { shouldDirty: true });
  };

  // Colleges grouped by city for the select.
  const byCity = new Map<string, typeof institutions>();
  for (const i of institutions) byCity.set(i.city, [...(byCity.get(i.city) ?? []), i]);

  const distance = college && location ? haversineKm(location, college.location) : null;

  return (
    <>
      <StepHeading title={t('wizard.step4.title')} intro={t('wizard.step4.intro')} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <TextField
          name="address.line1"
          label={t('wizard.step4.line1')}
          autoComplete="address-line1"
        />
        <TextField
          name="address.street"
          label={t('wizard.step4.street')}
          autoComplete="address-line2"
        />
        <TextField name="address.landmark" label={t('wizard.step4.landmark')} />
        <TextField
          name="address.locality"
          label={t('wizard.step4.locality')}
          hint={t('wizard.step4.localityHint')}
        />
        <TextField
          name="address.city"
          label={t('wizard.step4.city')}
          autoComplete="address-level2"
        />
        <TextField
          name="address.state"
          label={t('wizard.step4.state')}
          autoComplete="address-level1"
        />
        <TextField
          name="address.pin"
          label={t('wizard.step4.pin')}
          autoComplete="postal-code"
          maxLength={6}
        />
        <div>
          <label htmlFor={selectId} className={labelCls}>
            {t('wizard.step4.college')}
          </label>
          <select
            key={institutions.length}
            id={selectId}
            className={inputCls}
            {...register('nearestInstitutionId', {
              onChange: (e: React.ChangeEvent<HTMLSelectElement>) =>
                onCollegeChange(e.target.value),
            })}
          >
            <option value="">{t('wizard.step4.noCollege')}</option>
            {[...byCity].map(([cityName, list]) => (
              <optgroup key={cityName} label={cityName}>
                {list.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {distance !== null && (
            <p className="mt-1 text-xs text-gray-600">
              {t('wizard.step4.collegeDistance', { km: distance.toFixed(1) })}
            </p>
          )}
        </div>
      </div>
      <div className="mt-6">
        <p className="font-semibold text-gray-900">{t('wizard.step4.pin_title')}</p>
        <p className="mb-2 text-sm text-gray-600">{t('wizard.step4.pinPrivacy')}</p>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-purple-100" />}>
          <LocationPicker
            value={location}
            onChange={onPin}
            fallback={college?.location ?? null}
            college={college ? { ...college.location, name: college.name } : null}
          />
        </Suspense>
        <FormError message={locationError ? t('wizard.step4.pinRequired') : undefined} />
      </div>
    </>
  );
}

export function Step5() {
  const { t } = useTranslation();
  const { control, register } = useFormContext<WizardValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'occupancy' });
  const space = useWatch({ control, name: 'space' });
  const rows = useWatch({ control, name: 'occupancy' });
  const occError = useFieldError('occupancy');
  const used = new Set(rows.map((r) => r.sharing));
  const nextSharing = [1, 2, 3, 4].find((n) => !used.has(n));
  return (
    <>
      <StepHeading title={t('wizard.step5.title')} intro={t('wizard.step5.intro')} />
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <NumberField name="basics.guests" label={t('basics.guests')} min={1} />
        <NumberField name="basics.bedrooms" label={t('basics.bedrooms')} />
        <NumberField name="basics.beds" label={t('basics.beds')} min={1} />
        <NumberField name="basics.bathrooms" label={t('basics.bathrooms')} />
      </div>
      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-gray-900">{t('wizard.step5.rents')}</legend>
        <p className="mt-1 text-sm text-gray-600">
          {space === 'entire' ? t('wizard.step5.rentsEntire') : t('wizard.step5.rentsHint')}
        </p>
        <ul className="mt-4 space-y-4" role="list">
          {fields.map((f, i) => (
            <li
              key={f.id}
              className="grid grid-cols-2 gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-5 sm:items-end"
            >
              <div>
                <label htmlFor={`sharing-${f.id}`} className={labelCls}>
                  {t('property.sharing')}
                </label>
                <select
                  id={`sharing-${f.id}`}
                  className={inputCls}
                  {...register(`occupancy.${i}.sharing`, { setValueAs: (v) => Number(v) })}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n} disabled={n !== rows[i]?.sharing && used.has(n)}>
                      {t('sharing.n', { count: n })}
                    </option>
                  ))}
                </select>
              </div>
              <NumberField name={`occupancy.${i}.rent`} label={t('property.rent')} prefix="₹" />
              <NumberField
                name={`occupancy.${i}.deposit`}
                label={t('property.deposit')}
                prefix="₹"
              />
              <NumberField name={`occupancy.${i}.bedsAvailable`} label={t('property.bedsFree')} />
              <button
                type="button"
                onClick={() => remove(i)}
                disabled={fields.length === 1}
                className="min-h-11 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-30"
              >
                {t('wizard.remove')}
              </button>
            </li>
          ))}
        </ul>
        {nextSharing && space !== 'entire' && (
          <button
            type="button"
            onClick={() => append({ sharing: nextSharing })}
            className="mt-3 min-h-11 rounded-lg border-2 border-purple-500 px-4 font-medium text-purple-700 hover:bg-purple-50"
          >
            + {t('wizard.step5.addSharing')}
          </button>
        )}
        <FormError message={occError} />
      </fieldset>
    </>
  );
}

export function Step6({ media }: { media: WizardMedia }) {
  const { t } = useTranslation();
  const { control, register } = useFormContext<WizardValues>();
  const { fields, append, remove } = useFieldArray({ control, name: 'nearby' });
  const values = useWatch({ control }) as WizardValues;
  const foodType = values.food?.type ?? 'none';
  const metered = values.utilities?.electricity === 'metered';
  const ids = { food: useId(), elec: useId() };
  const preview = costBreakdown(toPayload(values, { draft: true }));
  return (
    <>
      <StepHeading title={t('wizard.step6.title')} intro={t('wizard.step6.intro')} />

      <fieldset className="mt-6">
        <legend className="text-lg font-semibold text-gray-900">{t('property.food')}</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor={ids.food} className={labelCls}>
              {t('wizard.step6.foodType')}
            </label>
            <select id={ids.food} className={inputCls} {...register('food.type')}>
              <option value="none">{t('wizard.step6.foodNone')}</option>
              <option value="veg">{t('food.veg')}</option>
              <option value="both">{t('food.both')}</option>
            </select>
          </div>
          <NumberField
            name="food.mealsPerDay"
            label={t('wizard.step6.meals')}
            max={4}
            disabled={foodType === 'none'}
          />
          <NumberField
            name="food.chargeMonthly"
            label={t('wizard.step6.foodCharge')}
            prefix="₹"
            disabled={foodType === 'none'}
          />
          <TextField
            className="sm:col-span-3"
            name="food.menuNote"
            label={`${t('wizard.step6.menu')} (${t('common.optional')})`}
            maxLength={300}
            disabled={foodType === 'none'}
          />
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-gray-900">{t('property.power')}</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={ids.elec} className={labelCls}>
              {t('cost.electricity')}
            </label>
            <select id={ids.elec} className={inputCls} {...register('utilities.electricity')}>
              <option value="included">{t('utilities.electricityIncluded')}</option>
              <option value="metered">{t('wizard.step6.metered')}</option>
            </select>
          </div>
          {metered && (
            <NumberField
              name="utilities.ratePerUnit"
              label={t('wizard.step6.rate')}
              prefix="₹"
              step={0.5}
              max={50}
            />
          )}
          <div>
            <CheckField name="utilities.inverterBackup" label={t('utilities.inverter')} />
            {values.utilities?.inverterBackup && (
              <NumberField
                name="utilities.inverterCharge"
                label={t('wizard.step6.monthlyCharge')}
                prefix="₹"
                hint={t('wizard.step6.zeroIncluded')}
              />
            )}
          </div>
          <div>
            <CheckField name="utilities.wifi" label={t('utilities.wifi')} />
            {values.utilities?.wifi && (
              <NumberField
                name="utilities.wifiCharge"
                label={t('wizard.step6.monthlyCharge')}
                prefix="₹"
                hint={t('wizard.step6.zeroIncluded')}
              />
            )}
          </div>
          <CheckField name="utilities.water24x7" label={t('utilities.water')} />
          <NumberField name="maintenanceMonthly" label={t('wizard.step6.maintenance')} prefix="₹" />
        </div>
      </fieldset>

      <ChipGroup
        name="amenities"
        legend={t('property.amenities')}
        options={AMENITIES.map((a) => ({ value: a, label: t(`amenity.${a}`) }))}
      />

      <fieldset className="mt-8">
        <legend className="text-lg font-semibold text-gray-900">{t('property.nearby')}</legend>
        <p className="mt-1 text-sm text-gray-600">{t('wizard.step6.nearbyHint')}</p>
        <ul className="mt-3 space-y-3" role="list">
          {fields.map((f, i) => (
            <li key={f.id} className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
              <div>
                <label htmlFor={`kind-${f.id}`} className={labelCls}>
                  {t('wizard.step6.kind')}
                </label>
                <select id={`kind-${f.id}`} className={inputCls} {...register(`nearby.${i}.kind`)}>
                  {NEARBY_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t(`nearby.${k}`)}
                    </option>
                  ))}
                </select>
              </div>
              <TextField
                name={`nearby.${i}.name`}
                label={t('wizard.step6.placeName')}
                maxLength={80}
              />
              <NumberField
                name={`nearby.${i}.distanceKm`}
                label={t('wizard.step6.km')}
                step={0.1}
                max={20}
              />
              <button
                type="button"
                onClick={() => remove(i)}
                className="min-h-11 rounded-lg px-3 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                {t('wizard.remove')}
              </button>
            </li>
          ))}
        </ul>
        {fields.length < 20 && (
          <button
            type="button"
            onClick={() => append({ kind: 'metro', name: '' })}
            className="mt-3 min-h-11 rounded-lg border-2 border-purple-500 px-4 font-medium text-purple-700 hover:bg-purple-50"
          >
            + {t('wizard.step6.addNearby')}
          </button>
        )}
      </fieldset>

      <section className="mt-8 rounded-lg bg-purple-50 p-4" aria-labelledby="preview-h">
        <h3 id="preview-h" className="text-lg font-semibold text-purple-800">
          {t('wizard.step6.preview')}
        </h3>
        <p className="mb-3 text-sm text-gray-700">{t('wizard.step6.previewHint')}</p>
        <CostBreakdown
          cost={preview}
          context={{
            foodType,
            electricity: values.utilities?.electricity ?? 'included',
            ratePerUnit: values.utilities?.ratePerUnit,
            inverterBackup: Boolean(values.utilities?.inverterBackup),
            wifi: Boolean(values.utilities?.wifi),
          }}
        />
        <p className="mt-3 text-sm text-gray-700">
          {t('wizard.step6.photosReady', { count: media.photos.length })}
        </p>
      </section>
    </>
  );
}
