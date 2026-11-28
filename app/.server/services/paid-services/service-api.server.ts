import * as cookie from 'cookie';
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import { isPublicOriginRequest } from '~/.server/lib/public-origin';
import { getRequestContext } from '~/.server/lib/request-context';
import { outletApiEndpoint } from '~/.server/services/outlet/outlet-api.service';
import { readUiLanguageHeader, UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { isServiceApiPath } from '~/lib/paid-services/paths';

import { serviceFeatures } from './service-features.server';

export const SERVICE_PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  Vary: 'Cookie, Accept-Language, ' + UI_LANGUAGE_HEADER,
};

export { serviceFeatures } from './service-features.server';

/** Forward only the signed user cookie and explicitly verified Origin. Never relay credentials to a seller URL. */
export async function serviceApi(
  request: Request,
  path: string,
  options: {
    method?: string;
    body?: unknown;
    locale?: string;
    registrationServiceId?: string;
    registrationVersionId?: string | null;
  } = {},
) {
  const method = options.method ?? 'GET';
  if (!isServiceApiPath(path, method)) throw new Response('Not found', { status: 404 });
  const endpoint = outletApiEndpoint(process.env, false);
  endpoint.pathname = `/api/${path}`;
  const incoming = new URL(request.url);
  for (const name of [
    'q',
    'cursor',
    'status',
    'embeddable',
    'limit',
    'serviceId',
    'entitlementId',
    'versionId',
  ]) {
    const value = incoming.searchParams.get(name);
    if (value && value.length <= 1024) endpoint.searchParams.set(name, value);
  }
  const direct = path.startsWith('x402/');
  if (
    method === 'GET' &&
    /^services\/[^/]+$/.test(path) &&
    incoming.searchParams.get('view') === 'card'
  )
    endpoint.searchParams.set('view', 'card');
  if (
    method === 'GET' &&
    /^outlet\/purchases\/services\/[^/]+$/.test(path) &&
    incoming.searchParams.get('includeRequest') === 'false'
  )
    endpoint.searchParams.set('includeRequest', 'false');
  if (direct) endpoint.search = '';
  else if (options.locale) endpoint.searchParams.set('locale', options.locale);
  if (
    method === 'GET' &&
    path === 'seller/service-registration-draft' &&
    options.registrationServiceId !== undefined
  ) {
    if (options.registrationServiceId)
      endpoint.searchParams.set('serviceId', options.registrationServiceId);
    else endpoint.searchParams.delete('serviceId');
  }
  if (
    method === 'GET' &&
    /^seller\/services\/[^/]+$/.test(path) &&
    options.registrationVersionId !== undefined
  ) {
    if (options.registrationVersionId)
      endpoint.searchParams.set('versionId', options.registrationVersionId);
    else endpoint.searchParams.delete('versionId');
  }
  const stream = method === 'GET' && path.endsWith('/events');
  const headers = new Headers({
    Accept: stream ? 'text/event-stream' : 'application/json',
  });
  const lastEvent = request.headers.get('Last-Event-ID');
  if (stream && lastEvent && /^[A-Za-z0-9_-]{1,128}$/.test(lastEvent))
    headers.set('Last-Event-ID', lastEvent);
  const session = cookie.parse(request.headers.get('Cookie') ?? '').user;
  if (session) headers.set('Cookie', cookie.serialize('user', session));
  const origin = request.headers.get('Origin');
  if (method !== 'GET' && origin) headers.set('Origin', origin);
  if (options.locale) headers.set('Accept-Language', options.locale);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (direct && method === 'POST') {
    const signature = request.headers.get('Payment-Signature');
    if (signature) {
      if (signature.length > 16_384 || !/^[A-Za-z0-9+/]+=*$/.test(signature))
        throw new Response('Invalid payment header', {
          status: 400,
          headers: SERVICE_PRIVATE_HEADERS,
        });
      headers.set('Payment-Signature', signature);
    }
  }
  const idempotency = request.headers.get('Idempotency-Key');
  if (idempotency && /^[A-Za-z0-9_-]{8,128}$/.test(idempotency))
    headers.set('Idempotency-Key', idempotency);
  try {
    const response = await fetch(endpoint, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(stream ? 120_000 : 20_000),
      ]),
    });
    if (stream && response.ok) {
      if (
        !response.body ||
        !response.headers.get('Content-Type')?.includes('text/event-stream')
      )
        throw new Error('Invalid event stream');
      return new Response(response.body, {
        headers: {
          ...SERVICE_PRIVATE_HEADERS,
          'Content-Type': 'text/event-stream',
          'X-Accel-Buffering': 'no',
        },
      });
    }
    const body = await response.text();
    if (
      body.length > 2_000_000 ||
      !response.headers.get('Content-Type')?.includes('application/json')
    )
      throw new Error('Invalid service response');
    JSON.parse(body);
    const responseHeaders = new Headers({
      ...SERVICE_PRIVATE_HEADERS,
      'Content-Type': 'application/json',
    });
    if (direct) {
      for (const name of ['Payment-Required', 'Payment-Response', 'Retry-After']) {
        const value = response.headers.get(name);
        if (value) responseHeaders.set(name, value);
      }
      const location = response.headers.get('Location');
      if (
        location &&
        /^\/api\/x402\/service-requests\/[A-Za-z0-9_-]{1,64}$/.test(location)
      )
        responseHeaders.set('Location', '/resources/paid-services/' + location.slice(5));
    }
    return new Response(body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    request.signal.throwIfAborted();
    return Response.json(
      { error: { code: 'SERVICE_UNAVAILABLE' } },
      { status: 503, headers: SERVICE_PRIVATE_HEADERS },
    );
  }
}

export async function serviceResource(args: LoaderFunctionArgs | ActionFunctionArgs) {
  const { request, context, params } = args;
  const path = params['*'] ?? '';
  const ctx = getRequestContext(context);
  if (path === 'features' && request.method === 'GET')
    return Response.json(serviceFeatures(), { headers: SERVICE_PRIVATE_HEADERS });
  if (!isServiceApiPath(path, request.method))
    throw new Response('Not found', { status: 404, headers: SERVICE_PRIVATE_HEADERS });
  const publicRead = request.method === 'GET' && /^services(?:\/[^/]+)?$/.test(path);
  if (publicRead && !serviceFeatures().catalog)
    throw new Response('Not found', { status: 404, headers: SERVICE_PRIVATE_HEADERS });
  if (!publicRead && !(await ctx.getUser()))
    throw new Response('Unauthorized', { status: 401, headers: SERVICE_PRIVATE_HEADERS });
  if (request.method === 'GET')
    return serviceApi(request, path, {
      locale: readUiLanguageHeader(request.headers) ?? ctx.getLanguage(),
    });
  if (
    !isPublicOriginRequest(request, {
      publicOrigin: process.env.PAID_SERVICES_PUBLIC_ORIGIN,
      nodeEnv: process.env.NODE_ENV,
    }) ||
    (request.headers.get('Sec-Fetch-Site') !== null &&
      request.headers.get('Sec-Fetch-Site') !== 'same-origin')
  )
    throw new Response('Forbidden', { status: 403, headers: SERVICE_PRIVATE_HEADERS });
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json')
    throw new Response('Unsupported media type', {
      status: 415,
      headers: SERVICE_PRIVATE_HEADERS,
    });
  const raw = await request.text();
  const registration =
    path === 'seller/service-registration-draft' ||
    path === 'seller/service-introduction-preview' ||
    path === 'seller/services' ||
    /^seller\/services\/[^/]+\/versions$/.test(path);
  const tooLarge = registration
    ? Buffer.byteLength(raw) > 256 * 1024
    : raw.length > 64_000;
  if (tooLarge)
    throw new Response('Payload too large', {
      status: 413,
      headers: SERVICE_PRIVATE_HEADERS,
    });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new Response('Invalid request', {
      status: 400,
      headers: SERVICE_PRIVATE_HEADERS,
    });
  }
  return serviceApi(request, path, {
    method: request.method,
    body,
    locale: ctx.getLanguage(),
  });
}
