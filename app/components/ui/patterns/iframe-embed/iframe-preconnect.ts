const PRECONNECT_ORIGIN_LIMIT = 8;
const preparedOrigins = new WeakMap<Document, Set<string>>();
const STATIC_HOSTS = new Set([
  'www.youtube-nocookie.com',
  'docs.google.com',
  'calendar.google.com',
  'drive.google.com',
]);
const NOTION_SITE = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.notion\.site$/;

/** Best-effort connection preparation, never a content request or a render gate. */
export function preconnectIframeSource(source: string | undefined, document?: Document) {
  if (!source || !document?.head) return;
  try {
    const url = new URL(source);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      (!STATIC_HOSTS.has(url.hostname) && !NOTION_SITE.test(url.hostname)) ||
      url.origin === document.location?.origin
    )
      return;

    let origins = preparedOrigins.get(document);
    if (!origins) preparedOrigins.set(document, (origins = new Set()));
    if (origins.has(url.origin) || origins.size >= PRECONNECT_ORIGIN_LIMIT) return;
    const existing = [
      ...document.head.querySelectorAll<HTMLLinkElement>('link[rel~="preconnect"]'),
    ].some((link) => new URL(link.href, document.baseURI).origin === url.origin);
    if (!existing) {
      const link = document.createElement('link');
      link.rel = 'preconnect';
      // Never expose the document path, ID, query or fragment in a resource hint.
      link.href = url.origin;
      // Iframes navigate with credentials; omit anonymous CORS preconnect mode.
      link.setAttribute('data-embed-preconnect', '');
      document.head.appendChild(link);
    }
    origins.add(url.origin);
  } catch {
    // A browser rejecting a hint must not prevent actual iframe admission.
  }
}
