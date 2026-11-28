import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';

import {
  SERVICE_PRIVATE_HEADERS,
  serviceApi,
  serviceFeatures,
} from './service-api.server';

export async function servicePageLoader(
  args: LoaderFunctionArgs,
  kind:
    | 'catalog'
    | 'detail'
    | 'seller'
    | 'manage'
    | 'history'
    | 'workspace'
    | 'run'
    | 'result'
    | 'order'
    | 'orders',
) {
  const ctx = getRequestContext(args.context);
  const language = ctx.getLanguage();
  const viewer = await ctx.getUser();
  const features = serviceFeatures();
  const isPublic = ['catalog', 'detail'].includes(kind);
  if (!isPublic && !viewer)
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  if (isPublic && !features.catalog)
    throw new Response('Not found', { status: 404, headers: SERVICE_PRIVATE_HEADERS });
  const id =
    args.params.serviceId ??
    args.params.runId ??
    args.params.resultId ??
    args.params.orderId;
  const serviceId =
    kind === 'history' ? new URL(args.request.url).searchParams.get('serviceId') : null;
  if (serviceId && !/^[\w-]{1,128}$/.test(serviceId))
    throw new Response('Invalid service ID', {
      status: 400,
      headers: SERVICE_PRIVATE_HEADERS,
    });
  const paths = {
    orders: 'service-orders',
    catalog: 'services',
    detail: `services/${id}`,
    seller: 'seller/services',
    manage: `seller/services/${id}`,
    history: 'service-runs',
    workspace: `service-workspaces/${id}`,
    run: `service-runs/${id}`,
    result: `service-results/${id}`,
    order: `service-orders/${id}`,
  };
  const response = await serviceApi(args.request, paths[kind], { locale: language });
  if (!response.ok) throw response;
  const payload: unknown = await response.json();
  return data(
    {
      payload,
      language,
      historyServiceId: serviceId,
      viewerId: viewer?.id ?? null,
      features,
    },
    { headers: SERVICE_PRIVATE_HEADERS },
  );
}
