import { useTranslation } from 'react-i18next';

// Phase 1 placeholder. Phase 3 ports the full legacy Home: SearchList hero -> results ->
// ContactUs -> Slider.
export default function HomePage() {
  const { t } = useTranslation();
  return (
    <section className="bg-purple-100 px-4 py-24 text-center">
      <h1 className="bg-gradient-to-r from-pink-500 to-violet-600 bg-clip-text text-4xl font-extrabold text-transparent md:text-6xl">
        {t('home.heroTitle')}
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-lg text-gray-700">{t('home.heroSubtitle')}</p>
    </section>
  );
}
