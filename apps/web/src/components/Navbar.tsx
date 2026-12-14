import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_LABELS, LANGUAGES, type Language } from '@nestville/shared';
import logo from '../assets/logo-house.png';

// Ported from legacy-frontend/src/components/Navbar.jsx: same item order and purple accents.
// Fixed: <a href> full reloads -> <NavLink>, Flowbite logo link -> "/", dead hamburger,
// alert() language picker -> react-i18next, kebab-case SVG attributes -> camelCase.

const linkBase =
  'block min-h-[44px] py-2 px-3 rounded md:min-h-0 md:p-0 md:border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500';
const linkIdle = `${linkBase} text-gray-900 hover:bg-purple-100 md:hover:bg-transparent md:hover:text-purple-700`;
const linkActive = `${linkBase} text-white bg-purple-700 md:bg-transparent md:text-purple-700 md:underline md:underline-offset-8`;

const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? linkActive : linkIdle);

export interface NavbarUser {
  name: string;
  dashboardPath: string;
}

interface NavbarProps {
  /** Logged-in user, if any (wired to auth in Phase 2). */
  user?: NavbarUser | null;
  onLogout?: () => void;
}

function Navbar({ user = null, onLogout }: NavbarProps) {
  const { t, i18n } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLLIElement>(null);
  const menuId = useId();
  const langMenuId = useId();
  const location = useLocation();

  // Close menus whenever the route changes (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
    setLangOpen(false);
  }

  // Close the language menu on outside click or Escape.
  useEffect(() => {
    if (!langOpen) return;
    const onClick = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [langOpen]);

  const selectLanguage = (lng: Language) => {
    void i18n.changeLanguage(lng);
    setLangOpen(false);
  };

  const current = (i18n.resolvedLanguage ?? 'en') as Language;

  return (
    <header className="sticky top-0 z-40">
      <nav className="bg-white border-b border-gray-200 shadow-sm" aria-label="Main">
        <div className="max-w-screen-xl flex flex-wrap items-center justify-between mx-auto p-4">
          <Link
            to="/"
            className="flex items-center space-x-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
            aria-label={t('nav.homeLink')}
          >
            <img src={logo} className="h-8 w-auto" alt="Nestville" width={40} height={32} />
            <span className="self-center text-2xl font-semibold whitespace-nowrap text-gray-900">
              Nestville
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex items-center p-2 w-11 h-11 justify-center text-sm text-gray-600 rounded-lg md:hidden hover:bg-purple-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
            aria-controls={menuId}
            aria-expanded={menuOpen}
          >
            <span className="sr-only">{menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}</span>
            {menuOpen ? (
              <svg
                className="w-5 h-5"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 14 14"
              >
                <path
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="m1 1 12 12M13 1 1 13"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 17 14"
              >
                <path
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M1 1h15M1 7h15M1 13h15"
                />
              </svg>
            )}
          </button>
          <div className={`${menuOpen ? 'block' : 'hidden'} w-full md:block md:w-auto`} id={menuId}>
            <ul className="font-medium flex flex-col p-4 md:p-0 mt-4 border border-gray-100 rounded-lg bg-gray-50 md:flex-row md:items-center md:space-x-8 md:mt-0 md:border-0 md:bg-white">
              <li>
                <NavLink to="/" end className={navClass}>
                  {t('nav.home')}
                </NavLink>
              </li>
              <li className="relative z-10" ref={langRef}>
                <button
                  type="button"
                  onClick={() => setLangOpen((o) => !o)}
                  className={`${linkIdle} w-full text-left`}
                  aria-haspopup="true"
                  aria-expanded={langOpen}
                  aria-controls={langMenuId}
                >
                  {t('nav.language')}
                  <span className="ml-1 text-xs text-purple-700">({current.toUpperCase()})</span>
                </button>
                {langOpen && (
                  <ul
                    id={langMenuId}
                    className="md:absolute bg-purple-100 left-0 mt-2 w-48 border border-gray-200 rounded-lg shadow-lg overflow-hidden"
                  >
                    {LANGUAGES.map((lng) => (
                      <li key={lng}>
                        <button
                          type="button"
                          lang={lng}
                          onClick={() => selectLanguage(lng)}
                          aria-current={lng === current ? 'true' : undefined}
                          className={`w-full text-left min-h-[44px] px-4 py-2 hover:bg-purple-200 focus:outline-none focus-visible:bg-purple-200 ${lng === current ? 'font-semibold text-purple-800' : ''}`}
                        >
                          {LANGUAGE_LABELS[lng]}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
              <li>
                <NavLink to="/about" className={navClass}>
                  {t('nav.about')}
                </NavLink>
              </li>
              <li>
                <NavLink to="/contact" className={navClass}>
                  {t('nav.contact')}
                </NavLink>
              </li>
              <li>
                <NavLink to="/list-property" className={navClass}>
                  {t('nav.listProperty')}
                </NavLink>
              </li>
              {user ? (
                <>
                  <li>
                    <NavLink to={user.dashboardPath} className={navClass}>
                      <span className="font-semibold">{user.name}</span>
                      <span className="text-gray-500"> · {t('nav.dashboard')}</span>
                    </NavLink>
                  </li>
                  {onLogout && (
                    <li>
                      <button
                        type="button"
                        onClick={onLogout}
                        className={`${linkIdle} w-full text-left`}
                      >
                        {t('nav.logout')}
                      </button>
                    </li>
                  )}
                </>
              ) : (
                <li>
                  <NavLink to="/login" className={navClass}>
                    {t('nav.login')}
                  </NavLink>
                </li>
              )}
            </ul>
          </div>
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
