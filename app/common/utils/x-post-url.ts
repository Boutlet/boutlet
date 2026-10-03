/** Keep this pure URL contract identical in WebApp and Server. */
export type XPost = { url: string; statusId: string };

const HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);
const STATUS_ID = /^[1-9]\d{0,19}$/;
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;

/** Recognize post destinations only; never follow redirects or parse user HTML. */
export function parseXPostUrl(value: string): XPost | null {
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port
    )
      return null;
    const parts = url.pathname.replace(/\/$/, '').slice(1).split('/');
    let statusId: string;
    let destination: string;
    let suffix: string[];
    if (parts[0] === 'i' && parts[1] === 'web' && parts[2] === 'status') {
      statusId = parts[3];
      destination = 'i/web';
      suffix = parts.slice(4);
    } else if (parts[1] === 'status' && HANDLE.test(parts[0])) {
      statusId = parts[2];
      destination = parts[0].toLowerCase() === 'i' ? 'i/web' : parts[0].toLowerCase();
      suffix = parts.slice(3);
    } else return null;
    if (!STATUS_ID.test(statusId ?? '')) return null;
    if (
      suffix.length &&
      !(
        suffix.length === 2 &&
        ['photo', 'video'].includes(suffix[0]) &&
        /^[1-9]\d*$/.test(suffix[1])
      )
    )
      return null;
    return { url: `https://x.com/${destination}/status/${statusId}`, statusId };
  } catch {
    return null;
  }
}

export function buildXPostUrl(statusId: string): string | null {
  return typeof statusId === 'string' && STATUS_ID.test(statusId)
    ? `https://x.com/i/web/status/${statusId}`
    : null;
}
