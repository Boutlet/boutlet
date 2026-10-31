import { redirect, replace } from 'react-router';

import { resolveHomeLocaleRoute } from '~/common/utils/site-home-locale';

/** Home HTML is still personalized even when its language is explicit in the URL. */
export function applyHomeLocaleHeaders(headers: Headers) {
  headers.set('Cache-Control', 'private, no-store');
  const vary = (headers.get('Vary') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!vary.includes('*')) {
    for (const name of ['Cookie', 'Accept-Language'])
      if (!vary.some((value) => value.toLowerCase() === name.toLowerCase()))
        vary.push(name);
    headers.set('Vary', vary.join(', '));
  }
  return headers;
}

/** Use the router's normalized URL, so .data transport state never reaches Location.
 * The preference is lazy: unrelated resources and explicit aliases do not read cookies.
 */
export function getHomeLocaleRedirect(
  url: URL,
  preferredLocale: () => string,
  method = 'GET',
): Response | null {
  if (method !== 'GET' && method !== 'HEAD') return null;
  const policy = resolveHomeLocaleRoute(
    url.pathname,
    url.pathname === '/' ? preferredLocale() : undefined,
  );
  if (!policy?.redirect) return null;
  return redirect(`${policy.redirect.path}${url.search}${url.hash}`, {
    status: policy.redirect.status,
    headers: applyHomeLocaleHeaders(new Headers()),
  });
}

/** A server cannot receive a fragment. Framework client loaders do receive it in
 * their normalized URL; retain it when following the server's negotiated home.
 */
export function finalizeHomeClientRedirect(
  error: unknown,
  url: URL,
  browserUrl?: URL,
): unknown {
  if (!(error instanceof Response) || ![302, 308].includes(error.status)) return error;
  const location = error.headers.get('Location');
  if (!location) return error;
  const destination = new URL(location, url);
  const policy = resolveHomeLocaleRoute(destination.pathname);
  if (destination.origin !== url.origin || !policy || policy.redirect) return error;
  if (!destination.hash) destination.hash = url.hash;
  // During a POP the browser has already selected the alias entry. Replace only
  // that entry; a pending PUSH from a detail page must keep its previous history.
  const sameEntry =
    browserUrl &&
    browserUrl.pathname === url.pathname &&
    browserUrl.search === url.search &&
    browserUrl.hash === url.hash;
  const respond = sameEntry ? replace : redirect;
  return respond(`${destination.pathname}${destination.search}${destination.hash}`, {
    status: error.status,
    headers: error.headers,
  });
}
