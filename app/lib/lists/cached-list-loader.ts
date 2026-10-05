import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { uiText } from '~/lib/i18n';
import { getSitePathLanguage } from '~/lib/i18n/site-path';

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
  const routeLanguage = getSitePathLanguage(new URL(request.url).pathname);
  if (
    !force &&
    session &&
    (!routeLanguage || routeLanguage === session.language) &&
    client.getQueryData(queryKey(session as Scope))
  ) {
    return { scope: session as Scope, page: undefined, generation };
  }
  const result = await serverLoader();
  // Observe the nested promise even if navigation/auth invalidates this envelope.
  void result.page.catch(() => undefined);
  if (request.signal.aborted) throw request.signal.reason;
  if (!isListGenerationCurrent(client, generation)) {
    throw new Response(
      uiText(
        'shared.yourListSessionHasChangedPleaseTryAgain_8eb66',
        {},
        result.scope.language,
      ),
      {
        status: 409,
      },
    );
  }
  setListSession(client, result.scope);
  return { ...result, generation: getListSession(client).generation };
}
