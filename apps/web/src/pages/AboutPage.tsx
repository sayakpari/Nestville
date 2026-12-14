import { useTranslation } from 'react-i18next';
import { FaHome, FaSearchLocation, FaUsers } from 'react-icons/fa';

// Ported from legacy-frontend/src/components/AboutPage.jsx: same three-card layout and purple
// accents, with Nestville's real description and the team credits.
const TEAM = ['Sayak Pari', 'Juhi Kumari', 'Akash Kumar'];

export default function AboutPage() {
  const { t } = useTranslation();
  const cards = [
    { Icon: FaHome, title: t('about.card1Title'), text: t('about.card1Text') },
    { Icon: FaSearchLocation, title: t('about.card2Title'), text: t('about.card2Text') },
    { Icon: FaUsers, title: t('about.card3Title'), text: t('about.card3Text') },
  ];
  return (
    <div className="min-h-screen bg-purple-50 p-4 py-12 sm:p-8">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-4xl font-bold text-purple-800 mb-8">{t('about.title')}</h1>
        <p className="text-lg text-gray-700 mb-4">{t('about.intro')}</p>
        <p className="text-lg text-gray-700 mb-12">{t('about.mission')}</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {cards.map(({ Icon, title, text }) => (
            <div key={title} className="bg-white p-6 rounded-xl shadow-lg">
              <Icon className="text-purple-600 text-5xl mb-4 mx-auto" aria-hidden="true" />
              <h2 className="text-xl font-semibold mb-2">{title}</h2>
              <p className="text-gray-600">{text}</p>
            </div>
          ))}
        </div>

        <section
          className="mt-16 bg-white rounded-xl shadow-lg p-6 sm:p-8"
          aria-labelledby="team-heading"
        >
          <h2 id="team-heading" className="text-2xl font-bold text-purple-800 mb-4">
            {t('about.teamTitle')}
          </h2>
          <p className="text-gray-700 mb-6">{t('about.teamText')}</p>
          <ul className="flex flex-wrap justify-center gap-3">
            {TEAM.map((name) => (
              <li
                key={name}
                className="rounded-full bg-purple-100 px-4 py-2 font-semibold text-purple-800"
              >
                {name}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-gray-600">
            {t('about.guide')}: <span className="font-semibold">Dr. Priyajit Biswas</span>
          </p>
        </section>

        <p className="mt-16 text-gray-700">{t('about.cta')}</p>
      </div>
    </div>
  );
}
