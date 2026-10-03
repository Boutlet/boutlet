/** Keep this pure URL contract identical in WebApp and Server. */
export type YouTubeVideo = {
  url: string;
  videoId: string;
  startSeconds?: number;
};

export const YOUTUBE_MAX_START_SECONDS = 31_536_000;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

function parseStart(value: string | null): number | undefined {
  if (!value) return undefined;
  let seconds: number;
  if (/^\d+$/.test(value)) {
    seconds = Number(value);
  } else {
    const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    if (!match || !match.slice(1).some(Boolean)) return undefined;
    seconds =
      Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
  }
  return Number.isSafeInteger(seconds) &&
    seconds >= 0 &&
    seconds <= YOUTUBE_MAX_START_SECONDS
    ? seconds
    : undefined;
}

/** Only supported, standalone video destinations; never resolve redirects or arbitrary HTML. */
export function parseYouTubeUrl(value: string): YouTubeVideo | undefined {
  const input = value.trim();
  if (!input || /[\s\\]/.test(input)) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !HOSTS.has(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port
    )
      return undefined;
    const parts = url.pathname.split('/').filter(Boolean);
    let videoId: string | null | undefined;
    if (url.hostname.toLowerCase() === 'youtu.be') {
      if (parts.length !== 1) return undefined;
      videoId = parts[0];
    } else if (/^\/watch\/?$/.test(url.pathname)) {
      videoId = url.searchParams.get('v');
    } else if (parts.length === 2 && ['shorts', 'live', 'embed'].includes(parts[0])) {
      videoId = parts[1];
    }
    if (!videoId || !VIDEO_ID.test(videoId)) return undefined;
    const hashTime = new URLSearchParams(url.hash.slice(1)).get('t');
    const startSeconds =
      parseStart(url.searchParams.get('start')) ??
      parseStart(url.searchParams.get('t')) ??
      parseStart(hashTime);
    url.protocol = 'https:';
    return { url: url.href, videoId, ...(startSeconds ? { startSeconds } : {}) };
  } catch {
    return undefined;
  }
}

export function buildYouTubeWatchUrl(
  videoId: string,
  startSeconds?: number,
): string | undefined {
  if (!VIDEO_ID.test(videoId)) return undefined;
  const url = new URL('https://www.youtube.com/watch');
  url.searchParams.set('v', videoId);
  if (startSeconds !== undefined) {
    if (parseStart(String(startSeconds)) === undefined) return undefined;
    if (startSeconds > 0) url.searchParams.set('t', String(startSeconds));
  }
  return url.href;
}

export function buildYouTubeEmbedUrl(video: YouTubeVideo, language = 'ko'): string {
  const url = new URL(`https://www.youtube-nocookie.com/embed/${video.videoId}`);
  url.searchParams.set('autoplay', '0');
  url.searchParams.set('controls', '1');
  url.searchParams.set('playsinline', '1');
  url.searchParams.set(
    'hl',
    /^(en|ja|ko)(-|$)/i.test(language) ? language.toLowerCase().split('-')[0] : 'ko',
  );
  if (video.startSeconds) url.searchParams.set('start', String(video.startSeconds));
  return url.href;
}
