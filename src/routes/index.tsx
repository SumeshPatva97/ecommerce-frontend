import { Navigate, type RouteObject } from 'react-router';

import { RequireAuth, RequireGuest, RequireVerified } from './guards/guards';
import { RootLayout } from './layouts/RootLayout';
import { PageLoading } from './pages/PageLoading';
import { RouteErrorPage } from './pages/RouteErrorPage';

/**
 * Storefront routes (FRONTEND_STRUCTURE.md §7). Every page is a lazy route module, so its code
 * loads when the route is first visited. Routes of later milestones (cart, checkout, orders, CMS
 * pages, brand listing) are not registered yet and answer with the 404 page.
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
            element: <RequireGuest />,
            children: [
              {
                path: 'login',
                lazy: async () => ({ Component: (await import('./pages/AuthPages')).LoginPage }),
              },
              {
                path: 'register',
                lazy: async () => ({ Component: (await import('./pages/AuthPages')).RegisterPage }),
              },
              {
                path: 'forgot-password',
                lazy: async () => ({
                  Component: (await import('./pages/AuthPages')).ForgotPasswordPage,
                }),
              },
            ],
          },
          {
            path: 'pages/:slug',
            lazy: async () => ({ Component: (await import('./pages/CmsPage')).CmsPage }),
          },
          {
            path: 'brands/:slug',
            lazy: async () => ({ Component: (await import('./pages/BrandPage')).BrandPage }),
          },
          {
            path: 'compare',
            lazy: async () => ({ Component: (await import('./pages/ComparePage')).ComparePage }),
          },
          {
            path: 'cart',
            lazy: async () => ({ Component: (await import('./pages/CartPage')).CartPage }),
          },
          {
            path: 'reset-password',
            lazy: async () => ({
              Component: (await import('./pages/AuthPages')).ResetPasswordPage,
            }),
          },
          {
            path: 'verify-email',
            lazy: async () => ({ Component: (await import('./pages/AuthPages')).VerifyEmailPage }),
          },
          {
            element: <RequireAuth />,
            children: [
              {
                path: 'orders/:orderNumber',
                lazy: async () => ({
                  Component: (await import('./pages/OrdersPages')).OrderDetailPage,
                }),
              },
              {
                element: <RequireVerified />,
                children: [
                  {
                    path: 'checkout',
                    lazy: async () => ({
                      Component: (await import('./layouts/CheckoutLayout')).CheckoutLayout,
                    }),
                    children: [
                      { index: true, element: <Navigate to="/checkout/address" replace /> },
                      {
                        path: 'address',
                        lazy: async () => ({
                          Component: (await import('./pages/CheckoutPages')).AddressStep,
                        }),
                      },
                      {
                        path: 'shipping',
                        lazy: async () => ({
                          Component: (await import('./pages/CheckoutPages')).ShippingStep,
                        }),
                      },
                      {
                        path: 'payment',
                        lazy: async () => ({
                          Component: (await import('./pages/CheckoutPages')).PaymentStep,
                        }),
                      },
                      {
                        path: 'review',
                        lazy: async () => ({
                          Component: (await import('./pages/CheckoutPages')).ReviewStep,
                        }),
                      },
                    ],
                  },
                  {
                    path: 'checkout/payment-status/:orderNumber',
                    lazy: async () => ({
                      Component: (await import('./pages/CheckoutPages')).PaymentStatusPage,
                    }),
                  },
                  {
                    path: 'checkout/confirmation/:orderNumber',
                    lazy: async () => ({
                      Component: (await import('./pages/CheckoutPages')).ConfirmationPage,
                    }),
                  },
                ],
              },
              {
                path: 'wishlist',
                lazy: async () => ({
                  Component: (await import('./pages/WishlistPage')).WishlistPage,
                }),
              },
              {
                path: 'account',
                lazy: async () => ({
                  Component: (await import('./layouts/AccountLayout')).AccountLayout,
                }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('./pages/AccountPages')).AccountOverviewPage,
                    }),
                  },
                  {
                    path: 'orders',
                    lazy: async () => ({
                      Component: (await import('./pages/OrdersPages')).OrdersPage,
                    }),
                  },
                  {
                    path: 'orders/:orderNumber',
                    lazy: async () => ({
                      Component: (await import('./pages/OrdersPages')).OrderAliasRedirect,
                    }),
                  },
                  {
                    path: 'reviews',
                    lazy: async () => ({
                      Component: (await import('./pages/ReviewsPages')).MyReviewsPage,
                    }),
                  },
                  {
                    path: 'profile',
                    lazy: async () => ({
                      Component: (await import('./pages/AccountPages')).ProfilePage,
                    }),
                  },
                  {
                    path: 'addresses',
                    lazy: async () => ({
                      Component: (await import('./pages/AccountPages')).AddressesPage,
                    }),
                  },
                  {
                    path: 'security',
                    lazy: async () => ({
                      Component: (await import('./pages/AccountPages')).SecurityPage,
                    }),
                  },
                  {
                    path: 'notifications',
                    lazy: async () => ({
                      Component: (await import('./pages/AccountPages')).NotificationsPage,
                    }),
                  },
                ],
              },
            ],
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
