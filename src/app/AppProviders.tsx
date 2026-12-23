import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';

import { bootstrapSession, initSession } from '@/features/auth';
import { initCartSync } from '@/features/cart';

/**
 * Everything the route tree needs around it: the query cache and a session. The session is
 * restored once when the application starts; until that has answered, guarded pages wait.
 */
export function AppProviders({
  queryClient,
  children,
}: {
  queryClient: QueryClient;
  children: ReactNode;
}) {
  useEffect(() => {
    const stopSession = initSession(queryClient);
    // A guest's cart lines move to the customer's cart as soon as a session exists.
    const stopCartSync = initCartSync(queryClient);
    void bootstrapSession();
    return () => {
      stopCartSync();
      stopSession();
    };
  }, [queryClient]);
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
