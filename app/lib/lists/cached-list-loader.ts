import type { QueryClient, QueryKey } from '@tanstack/react-query';

import {
  getListSession,
  isListGenerationCurrent,
  type ListSession,
  setListSession,
} from './list-session';

/** A cached navigation returns no promise: the complete list already lives in Query. */
export async function loadCachedList<Page, Scope extends ListSession>({
  client,
  request,
  queryKey,
  serverLoader,
  force = false,
}: {
  client: QueryClient;
  request: Request;
  queryKey: (scope: Scope) => QueryKey;
  serverLoader: () => Promise<{ scope: Scope; page: Promise<Page> }>;
  force?: boolean;
}) {
  const { session, generation } = getListSession(client);
  if (!force && session && client.getQueryData(queryKey(session as Scope))) {
    return { scope: session as Scope, page: undefined, generation };
  }
  const result = await serverLoader();
  // Observe the nested promise even if navigation/auth invalidates this envelope.
  void result.page.catch(() => undefined);
  if (request.signal.aborted) throw request.signal.reason;
  if (!isListGenerationCurrent(client, generation)) {
    throw new Response('목록 세션이 변경되었습니다. 다시 시도해 주세요.', {
      status: 409,
    });
  }
  setListSession(client, result.scope);
  return { ...result, generation: getListSession(client).generation };
}
