import React, {useEffect, useMemo, useState} from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
// Lazy require to avoid type resolution issues if packages are not typed

const {persistQueryClient} = require('@tanstack/query-persist-client-core');

const {createAsyncStoragePersister} = require('@tanstack/query-async-storage-persister');
import AsyncStorage from '@react-native-async-storage/async-storage';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'offlineFirst',
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
      gcTime: 1000 * 60 * 60 * 24, // 24 hours to keep cache available offline longer
    },
  },
});

export default function QueryProvider({children}: {children: React.ReactNode}): React.JSX.Element {
  const [isReady, setIsReady] = useState<boolean>(false);

  useEffect(() => {
    const setup = async () => {
      try {
        const persister = createAsyncStoragePersister({
          storage: AsyncStorage,
          key: 'rq-cache',
          throttleTime: 1500,
          serialize: (client: any) => JSON.stringify(client),
          deserialize: (cached: string) => JSON.parse(cached),
        });
        await persistQueryClient({
          queryClient: queryClient,
          persister,
          maxAge: 1000 * 60 * 60 * 24, // 24h cache age
          buster: 'v1',
        });
      } catch {}
      finally {
        setIsReady(true);
      }
    };
    setup();
  }, []);

  // Wait for cache to be ready before rendering authenticated content
  // This prevents race conditions with authentication restoration
  if (!isReady) {
    console.log('[QueryProvider] Waiting for cache to be ready...');
    return <>{children}</>; // render children; cache will hydrate asap
  }

  console.log('[QueryProvider] Cache is ready, rendering QueryClientProvider');
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}


