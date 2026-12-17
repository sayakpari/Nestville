import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PROJECT_ADDRESS } from '@nestville/shared';

// Ported from legacy-frontend/src/components/Footer.jsx (purple gradient, column grid, divider,
// bottom row). All copied "Book My PG" text, the Chennai lists and the phone number are gone:
// every line here is Nestville's own, and every item is a real link.

const linkClass =
  'inline-block py-1 hover:underline underline-offset-4 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white';

function Footer() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  const pages = [
    { to: '/', label: t('nav.home') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
    { to: '/list-property', label: t('nav.listProperty') },
    { to: '/terms', label: t('footer.terms') },
    { to: '/privacy', label: t('footer.privacy') },
  ];

  const explore = [
    { to: '/search?q=Garia', label: t('footer.nearNsec') },
    { to: '/search?q=Jadavpur', label: t('footer.nearJu') },
    { to: '/search?q=Salt%20Lake', label: t('footer.nearSaltLake') },
    { to: '/search?q=Kukatpally', label: t('footer.nearJntuh') },
    { to: '/search?q=Gachibowli', label: t('footer.nearGachibowli') },
    { to: '/search?type=pg&gender=female', label: t('footer.girlsPg') },
    { to: '/search?type=mess', label: t('footer.messes') },
  ];

  return (
    <footer className="bg-gradient-to-r from-purple-700 to-purple-900 text-white px-6 py-10 md:px-20">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10">
        <div>
          <h2 className="text-lg font-bold mb-2">{t('footer.aboutTitle')}</h2>
          <p className="text-sm leading-relaxed text-purple-100">{t('footer.aboutText')}</p>
        </div>

        <div>
          <h2 className="text-md font-semibold mb-2 uppercase tracking-wide">
            {t('footer.contactTitle')}
          </h2>
          <address className="not-italic text-sm leading-relaxed text-purple-100">
            {PROJECT_ADDRESS}
          </address>
          <Link to="/contact" className={`${linkClass} mt-2 text-sm font-semibold`}>
            {t('nav.contact')} →
          </Link>
        </div>

        <nav aria-label={t('footer.pagesTitle')}>
          <h2 className="text-md font-semibold mb-2 uppercase tracking-wide">
            {t('footer.pagesTitle')}
          </h2>
          <ul className="space-y-1 text-sm">
            {pages.map((p) => (
              <li key={p.to}>
                <Link to={p.to} className={linkClass}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label={t('footer.exploreTitle')}>
          <h2 className="text-md font-semibold mb-2 uppercase tracking-wide">
            {t('footer.exploreTitle')}
          </h2>
          <ul className="space-y-1 text-sm">
            {explore.map((p) => (
              <li key={p.to}>
                <Link to={p.to} className={linkClass}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <hr className="my-8 border-purple-400" />

      <div className="flex flex-col gap-2 text-sm text-purple-100 md:flex-row md:justify-between">
        <p>{t('footer.copyright', { year })}</p>
        <p className="md:max-w-2xl md:text-right">{t('footer.credits')}</p>
      </div>
    </footer>
  );
}

export default Footer;
