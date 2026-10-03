/** Keep this pure URL contract identical in WebApp and Server. */
export type ThreadsPost = { url: string; shortcode: string };
export type ThreadsShare = { url: string; token: string };

const HOSTS = new Set([
  'threads.com',
  'www.threads.com',
  'threads.net',
  'www.threads.net',
]);
const SHORTCODE = /^[A-Za-z0-9_-]{1,64}$/;
const HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** Recognize public post URLs only; never follow redirects or parse user HTML. */
export function parseThreadsPostUrl(value: string): ThreadsPost | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return null;
  // URL normalizes default ports away, so reject explicit ports before parsing.
  const destination = input.replace(/^https?:\/\//i, '');
  const authority = destination.split(/[/?#]/, 1)[0];
  const authoredPath = destination.slice(authority.length).split(/[?#]/, 1)[0];
  if (/[:@]/.test(authority)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== authoredPath
    )
      return null;
    const parts = url.pathname.replace(/\/$/, '').slice(1).split('/');
    if (parts.length === 2 && parts[0] === 't' && SHORTCODE.test(parts[1])) {
      return { url: `https://www.threads.com/t/${parts[1]}`, shortcode: parts[1] };
    }
    if (
      parts.length === 3 &&
      parts[0].startsWith('@') &&
      HANDLE.test(parts[0].slice(1)) &&
      parts[1] === 'post' &&
      SHORTCODE.test(parts[2])
    ) {
      return {
        url: `https://www.threads.com/${parts[0].toLowerCase()}/post/${parts[2]}`,
        shortcode: parts[2],
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildThreadsPostUrl(shortcode: string): string | null {
  return typeof shortcode === 'string' && SHORTCODE.test(shortcode)
    ? `https://www.threads.com/t/${shortcode}`
    : null;
}

/** Share tokens identify redirect links, not embeddable post shortcodes. */
export function parseThreadsShareUrl(value: string): ThreadsShare | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return null;
  const destination = input.replace(/^https?:\/\//i, '');
  const authority = destination.split(/[/?#]/, 1)[0];
  const authoredPath = destination.slice(authority.length).split(/[?#]/, 1)[0];
  if (/[:@]/.test(authority)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== authoredPath
    )
      return null;
    const parts = url.pathname.replace(/\/$/, '').slice(1).split('/');
    if (parts.length !== 2 || parts[0] !== 'share' || !SHORTCODE.test(parts[1]))
      return null;
    return { url: `https://www.threads.com/share/${parts[1]}/`, token: parts[1] };
  } catch {
    return null;
  }
}
