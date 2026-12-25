import { Outlet, ScrollRestoration, useLocation } from 'react-router';

import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { CompareTray } from '@/features/compare';

/** The compare page is the list itself, and checkout keeps the visitor's attention on paying. */
const WITHOUT_TRAY = /^\/(compare|checkout)(\/|$)/i;

/**
 * Frame of every public page: skip link, announcement, header, the page, the compare tray (while
 * the compare list has pieces), footer.
 */
export function RootLayout() {
  const { pathname } = useLocation();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main" tabIndex={-1} className="min-h-[50vh] outline-none">
        <Outlet />
      </main>
      {!WITHOUT_TRAY.test(pathname) && <CompareTray />}
      <Footer />
      <ScrollRestoration />
    </>
  );
}
