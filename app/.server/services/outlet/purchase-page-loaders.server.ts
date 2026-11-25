import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  SERVICE_PRIVATE_HEADERS,
  serviceApi,
} from '~/.server/services/paid-services/service-api.server';
import type { PurchaseDto } from '~/lib/outlet/purchases';

export async function purchasePageLoader(args: LoaderFunctionArgs, detail = false) {
  const ctx = getRequestContext(args.context);
  const viewer = await ctx.getUser();
  if (!viewer)
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  const language = ctx.getLanguage();
  let path = 'outlet/purchases';
  if (detail) {
    const { purchaseKind, purchaseId } = args.params;
    if (
      !['sections', 'services'].includes(purchaseKind ?? '') ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(purchaseId ?? '')
    )
      throw new Response('Not found', { status: 404, headers: SERVICE_PRIVATE_HEADERS });
    path += `/${purchaseKind}/${purchaseId}`;
  }
  const response = await serviceApi(args.request, path, { locale: language });
  if (!response.ok) throw response;
  const payload = (await response.json()) as
    | PurchaseDto
    | { items: PurchaseDto[]; cursor: string | null };
  return data(
    { payload, language, viewerId: viewer.id },
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}
