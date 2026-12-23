import type { RouteObject } from 'react-router';

import { RootLayout } from './layouts/RootLayout';
import { PageLoading } from './pages/PageLoading';
import { RouteErrorPage } from './pages/RouteErrorPage';

/**
 * Storefront routes (FRONTEND_STRUCTURE.md §7). Every page is a lazy route module, so its code
 * loads when the route is first visited. Routes of later milestones (cart, checkout, account,
 * auth, CMS pages, brand listing) are not registered yet and answer with the 404 page.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import('./pages/HomePage')).HomePage }),
          },
          {
            path: 'c/:categorySlug',
            lazy: async () => ({ Component: (await import('./pages/CategoryPage')).CategoryPage }),
          },
          {
            path: 'collections/:slug',
            lazy: async () => ({
              Component: (await import('./pages/CollectionPage')).CollectionPage,
            }),
          },
          {
            path: 'p/:productSlug',
            lazy: async () => ({ Component: (await import('./pages/ProductPage')).ProductPage }),
          },
          {
            path: 'search',
            lazy: async () => ({ Component: (await import('./pages/SearchPage')).SearchPage }),
          },
          {
            path: '*',
            lazy: async () => ({ Component: (await import('./pages/NotFoundPage')).NotFoundPage }),
          },
        ],
      },
    ],
  },
];
