import { HIGH_PRIORITY } from '../../lib/dom';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Institution } from '@nestville/shared';
import InstitutionAutocomplete from '../InstitutionAutocomplete';
import { useAuth } from '../../auth/context';
import { useInstitutions } from '../../hooks/useInstitutions';
import { searchHref } from '../../lib/searchParams';
import hero800 from '../../assets/hero-800.webp';
import hero1600 from '../../assets/hero.webp';

// Legacy SearchList classes; the dark fields use bg-black/60 (not /40) for readable contrast.
const field =
  'w-full rounded-lg border border-purple-300 bg-black/60 p-3 text-white placeholder-white/80 focus:outline-none focus:ring-2 focus:ring-purple-500';
const label = 'mb-2 font-medium text-gray-800';

/** Port of the legacy SearchList hero: role, organisation, gender, place → /search. */
export default function HeroSearch() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: institutions = [] } = useInstitutions();
  const ids = { role: useId(), gender: useId(), place: useId() };
  const profile = user?.tenantProfile;

  const [role, setRole] = useState<string>(profile?.occupation ?? 'student');
  const [gender, setGender] = useState<string>(profile?.gender ?? '');
  const [place, setPlace] = useState('');
  // undefined = untouched, so the logged-in tenant's own college is used by default.
  const [inst, setInst] = useState<Institution | null | undefined>(undefined);
  const profileInst = institutions.find((i) => i.id === profile?.institutionId) ?? null;
  const chosen = inst === undefined ? profileInst : inst;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(
      searchHref({
        near: chosen?.id,
        nearLabel: chosen?.shortName,
        q: place.trim() || undefined,
        gender: gender === 'male' || gender === 'female' ? gender : undefined,
        sort: chosen ? 'distance' : undefined,
      }),
    );
  };

  return (
    <section className="relative isolate flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-4 py-12 text-white sm:px-6">
      <img
        src={hero1600}
        srcSet={`${hero800} 800w, ${hero1600} 1600w`}
        sizes="100vw"
        alt=""
        {...HIGH_PRIORITY}
        className="absolute inset-0 -z-10 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 -z-10 bg-black/45" aria-hidden />
      <h1 className="mb-10 bg-gradient-to-r from-pink-500 to-violet-500 bg-clip-text text-center text-4xl font-extrabold text-transparent drop-shadow-lg md:text-5xl">
        {t('home.heroTitle')}
      </h1>
      <form
        onSubmit={onSubmit}
        role="search"
        aria-label={t('hero.formLabel')}
        className="flex w-full max-w-6xl flex-col gap-6 rounded-xl bg-white/80 p-6 shadow-2xl backdrop-blur-md md:flex-row md:p-10"
      >
        <div className="flex w-full flex-col md:w-1/5">
          <label htmlFor={ids.role} className={label}>
            {t('hero.role')}
          </label>
          <select
            id={ids.role}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className={field}
          >
            <option className="text-gray-900" value="student">
              {t('hero.roles.student')}
            </option>
            <option className="text-gray-900" value="professional">
              {t('hero.roles.professional')}
            </option>
            <option className="text-gray-900" value="other">
              {t('hero.roles.other')}
            </option>
          </select>
        </div>
        <div className="flex w-full flex-col md:w-1/4">
          <InstitutionAutocomplete
            key={profileInst?.id ?? 'none'}
            label={t('hero.details')}
            placeholder={t(
              role === 'professional' ? 'hero.officePlaceholder' : 'hero.orgPlaceholder',
            )}
            labelClassName={label}
            inputClassName={field}
            initialText={profileInst?.name ?? ''}
            onSelect={(i) => setInst(i)}
          />
        </div>
        <div className="flex w-full flex-col md:w-1/5">
          <label htmlFor={ids.gender} className={label}>
            {t('hero.gender')}
          </label>
          <select
            id={ids.gender}
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className={field}
          >
            <option className="text-gray-900" value="">
              {t('hero.genders.any')}
            </option>
            <option className="text-gray-900" value="male">
              {t('hero.genders.male')}
            </option>
            <option className="text-gray-900" value="female">
              {t('hero.genders.female')}
            </option>
            <option className="text-gray-900" value="other">
              {t('hero.genders.other')}
            </option>
          </select>
        </div>
        <div className="flex w-full flex-col md:w-1/3">
          <label htmlFor={ids.place} className={label}>
            {t('hero.place')}
          </label>
          <input
            id={ids.place}
            type="text"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={t('hero.placePlaceholder')}
            className={field}
            maxLength={60}
          />
        </div>
        <div className="flex w-full items-end md:w-auto">
          <button
            type="submit"
            className="min-h-11 w-full whitespace-nowrap rounded-full bg-purple-600 px-6 py-3 font-semibold text-white shadow-md transition-all duration-300 hover:bg-purple-700 focus-visible:ring-4 focus-visible:ring-purple-300 md:w-auto"
          >
            {t('hero.submit')}
          </button>
        </div>
      </form>
    </section>
  );
}
