import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { routes } from '@/routes';

import { AppProviders } from './AppProviders';
import { createQueryClient } from './queryClient';

export function App() {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(() => createBrowserRouter(routes));
  return (
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
