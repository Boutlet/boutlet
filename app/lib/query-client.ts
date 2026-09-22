import { isServer, QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
  return new QueryClient();
}

let browserQueryClient: QueryClient | undefined;

/** A browser session shares one cache; separate SSR renders never share data. */
export function getQueryClient() {
  if (isServer) return createQueryClient();
  return (browserQueryClient ??= createQueryClient());
}
