import { BOUTLET_SITE_ORIGIN } from '~/lib/seo/constants';

/** Check the raw form before URL normalization can discard paths or credentials. */
function parseOrigin(value: string): URL | null {
  if (!/^https?:\/\/(?:\[[0-9a-f:.]+\]|[^:[\]/\\?#\s,@%]+)(?::\d{1,5})?\/?$/i.test(value))
    return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function normalizedHost(value: string, protocol: string): string | null {
  if (!value || /[/\\?#\s,@%]/.test(value)) return null;
  const url = parseOrigin(`${protocol}//${value}`);
  return url?.host ?? null;
}

function isLoopback(url: URL): boolean {
  return (
    url.hostname === 'localhost' ||
    url.hostname === '[::1]' ||
    /^127\.\d+\.\d+\.\d+$/.test(url.hostname)
  );
}

/** Validate against the public authority when HTTPS terminates at the proxy. */
export function isPublicOriginRequest(
  request: Request,
  { publicOrigin, nodeEnv }: { publicOrigin?: string; nodeEnv?: string },
): boolean {
  const deployed = ['production', 'staging'].includes(
    nodeEnv?.trim().toLowerCase() ?? '',
  );
  const hasPublicOrigin = publicOrigin !== undefined || deployed;
  const requestUrl = new URL(request.url);
  const expected = parseOrigin(
    hasPublicOrigin ? (publicOrigin ?? BOUTLET_SITE_ORIGIN).trim() : requestUrl.origin,
  );
  const origin = parseOrigin(request.headers.get('Origin') ?? '');
  const host = request.headers.get('Host');

  return Boolean(
    expected &&
    (!hasPublicOrigin ||
      expected.protocol === 'https:' ||
      (!deployed && isLoopback(expected))) &&
    origin?.origin === expected.origin &&
    !requestUrl.username &&
    !requestUrl.password &&
    (requestUrl.protocol === expected.protocol ||
      (expected.protocol === 'https:' && requestUrl.protocol === 'http:')) &&
    normalizedHost(requestUrl.host, expected.protocol) === expected.host &&
    (!hasPublicOrigin || host !== null) &&
    (host === null || normalizedHost(host, expected.protocol) === expected.host),
  );
}
