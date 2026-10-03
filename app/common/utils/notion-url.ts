/** Keep this pure URL contract identical in WebApp and Server. */
export type NotionSource = {
  url: string;
  embedUrl: string;
  documentId: string;
  viewId?: string;
};
export type NotionResolvableSource = { url: string; documentId?: string };

const PAGE_ID =
  /^(?:[a-f\d]{32}|[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i;
const SITE_HOST = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.notion\.site$/;
const LEGACY_HOST = /^(?:www\.)?notion\.so$/;
const SLUG = /^[a-z\d](?:[a-z\d-]{0,58}[a-z\d])?$/i;

function id(value: string): string | null {
  return PAGE_ID.test(value) ? value.replace(/-/g, '').toLowerCase() : null;
}
function pageId(segment: string): string | null {
  try {
    const decoded = decodeURIComponent(segment);
    if (decoded.length > 256 || !/^[\p{L}\p{N}_-]+$/u.test(decoded)) return null;
    const direct = id(decoded);
    if (direct) return direct;
    const titled =
      /^.+-([a-f\d]{32}|[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i.exec(
        decoded,
      );
    return titled ? id(titled[1]) : null;
  } catch {
    return null;
  }
}
function parseSource(value: string): URL | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || input.length > 2048 || /[\s\\]/.test(input)) return null;
  const destination = input.replace(/^https?:\/\//i, '');
  const authority = destination.split(/[/?#]/, 1)[0];
  const path = destination.slice(authority.length).split(/[?#]/, 1)[0];
  if (/[:@]/.test(authority)) return null;
  try {
    const source = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(source.protocol) ||
      source.username ||
      source.password ||
      source.port ||
      (!SITE_HOST.test(source.hostname) && !LEGACY_HOST.test(source.hostname)) ||
      source.pathname !== (path || '/').replace(/[^\p{ASCII}]+/gu, encodeURI)
    )
      return null;
    source.protocol = 'https:';
    source.hash = '';
    return source;
  } catch {
    return null;
  }
}
function viewId(source: URL): string | null | undefined {
  const values = source.searchParams.getAll('v');
  return values.length > 1 ? null : values.length ? id(values[0]) : undefined;
}
/** Only Notion's published site hosts and page identities build official widgets. */
export function parseNotionUrl(value: string): NotionSource | null {
  const source = parseSource(value);
  if (!source || !SITE_HOST.test(source.hostname)) return null;
  const match = /^\/(?:ebd\/)?([^/]+)\/?$/.exec(source.pathname);
  if (!match) return null;
  const documentId = pageId(match[1]);
  if (!documentId) return null;
  if (source.pathname.startsWith('/ebd/') && !id(match[1])) return null;
  const view = viewId(source);
  if (view === null) return null;
  const url = new URL(`https://${source.hostname}/${documentId}`);
  if (view) url.searchParams.set('v', view);
  const embedUrl = new URL(url.href);
  embedUrl.pathname = `/ebd/${documentId}`;
  return {
    url: url.href,
    embedUrl: embedUrl.href,
    documentId,
    ...(view && { viewId: view }),
  };
}
/** Candidates need a verified public redirect/canonical URL; this does not grant access. */
export function parseNotionResolvableUrl(value: string): NotionResolvableSource | null {
  if (parseNotionUrl(value)) return null;
  const source = parseSource(value);
  if (!source) return null;
  const view = viewId(source);
  if (view === null) return null;
  let documentId: string | null = null;
  if (LEGACY_HOST.test(source.hostname)) {
    const match = /^\/(?:[A-Za-z\d_-]{1,64}\/)?([^/]+)\/?$/.exec(source.pathname);
    if (!match) return null;
    documentId = pageId(match[1]);
    if (!documentId) return null;
  } else {
    const segment = source.pathname.replace(/^\//, '').replace(/\/$/, '');
    if (segment && !SLUG.test(segment)) return null;
    if (segment === 'ebd' || segment === 'api' || segment === 'login') return null;
  }
  source.pathname = source.pathname.replace(/\/$/, '') || '/';
  source.search = '';
  if (view) source.searchParams.set('v', view);
  return { url: source.href, ...(documentId && { documentId }) };
}
