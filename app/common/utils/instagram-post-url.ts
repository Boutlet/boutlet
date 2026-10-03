/** Keep this pure URL contract identical in WebApp and Server. */
export type InstagramPostKind = 'post' | 'reel';
export type InstagramPost = {
  url: string;
  shortcode: string;
  kind: InstagramPostKind;
};

const HOSTS = new Set(['instagram.com', 'www.instagram.com']);
const SHORTCODE = /^[A-Za-z0-9_-]{1,64}$/;

/** Recognize public post/reel URLs only; never fetch or parse user HTML. */
export function parseInstagramPostUrl(value: string): InstagramPost | null {
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return null;
  // URL normalizes default ports and dot segments, so reject them as authored.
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
    if (
      parts.length !== 2 ||
      !['p', 'reel'].includes(parts[0]) ||
      !SHORTCODE.test(parts[1])
    )
      return null;
    const kind = parts[0] === 'reel' ? 'reel' : 'post';
    return {
      url: `https://www.instagram.com/${parts[0]}/${parts[1]}/`,
      shortcode: parts[1],
      kind,
    };
  } catch {
    return null;
  }
}

export function buildInstagramPostUrl(
  shortcode: string,
  kind: InstagramPostKind = 'post',
): string | null {
  return typeof shortcode === 'string' &&
    SHORTCODE.test(shortcode) &&
    (kind === 'post' || kind === 'reel')
    ? `https://www.instagram.com/${kind === 'reel' ? 'reel' : 'p'}/${shortcode}/`
    : null;
}
