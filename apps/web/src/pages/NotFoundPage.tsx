import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="text-6xl font-extrabold text-purple-700">404</p>
      <h1 className="mt-4 text-2xl font-bold text-gray-900">{t('notFound.title')}</h1>
      <p className="mt-2 text-gray-600">{t('notFound.text')}</p>
      <Link
        to="/"
        className="mt-8 inline-flex min-h-[44px] items-center rounded-lg bg-purple-700 px-6 font-semibold text-white hover:bg-purple-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-purple-300"
      >
        {t('notFound.back')}
      </Link>
    </section>
  );
}
