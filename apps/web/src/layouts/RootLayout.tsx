import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import PageLoader from '../components/PageLoader';
import ScrollToTop from '../components/ScrollToTop';
import WakingServerBanner from '../components/WakingServerBanner';
import VerifyEmailBanner from '../components/VerifyEmailBanner';
import DemoBanner from '../components/DemoBanner';

/** Navbar and Footer live INSIDE the router (legacy bug: they were rendered outside it). */
export default function RootLayout() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-purple-700 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('common.skipToContent')}
      </a>
      <ScrollToTop />
      <Navbar />
      <VerifyEmailBanner />
      <DemoBanner />
      <main id="main" className="flex-1" tabIndex={-1}>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <WakingServerBanner />
    </div>
  );
}
