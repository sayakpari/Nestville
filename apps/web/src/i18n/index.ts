import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { LANGUAGES } from '@nestville/shared';
import en from './locales/en.json';

export const LANGUAGE_STORAGE_KEY = 'nestville.lang';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // English ships with the app; Hindi and Bengali load on demand (see loadLanguage below).
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    react: { bindI18nStore: 'added' },
    fallbackLng: 'en',
    supportedLngs: [...LANGUAGES],
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false }, // React already escapes output
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
    },
  });

const syncHtmlLang = (lng: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lng.split('-')[0] ?? 'en';
};
const LOADERS: Record<string, () => Promise<{ default: Record<string, unknown> }>> = {
  hi: () => import('./locales/hi.json'),
  bn: () => import('./locales/bn.json'),
};

/** Loads a language's strings the first time it is used; the UI re-renders when they arrive. */
async function loadLanguage(lng: string) {
  const code = lng.split('-')[0] ?? 'en';
  const load = LOADERS[code];
  if (!load || i18n.hasResourceBundle(code, 'translation')) return;
  const { default: strings } = await load();
  i18n.addResourceBundle(code, 'translation', strings, true, true);
}

/** Switches language after its strings have loaded, so nothing flashes in English. */
export async function changeLanguage(lng: string) {
  await loadLanguage(lng);
  await i18n.changeLanguage(lng);
}

i18n.on('languageChanged', syncHtmlLang);
syncHtmlLang(i18n.language || 'en');
// A saved or browser language other than English: load it, then re-resolve.
if (LOADERS[(i18n.language || 'en').split('-')[0] ?? 'en']) void changeLanguage(i18n.language);

export default i18n;
