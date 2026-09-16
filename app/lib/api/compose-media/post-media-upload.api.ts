import { safeFetch } from '~/lib/fetch';
import { isRecord } from '~/lib/posts/home-posts.dto';

const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
};
const videoExtensions: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};
export const POST_MEDIA_ACCEPT = [
  ...Object.keys(imageExtensions),
  ...Object.keys(videoExtensions),
].join(',');
export const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const POST_VIDEO_MAX_BYTES = 300 * 1024 * 1024;
export type PostMediaKind = 'image' | 'video';
export type UploadedPostMedia = { fileId: string; url: string; status: 'processing' };

export function validatePostMediaFile(file: File): PostMediaKind {
  const kind = Object.hasOwn(imageExtensions, file.type)
    ? 'image'
    : Object.hasOwn(videoExtensions, file.type)
      ? 'video'
      : null;
  if (!kind)
    throw new Error(
      'JPG, PNG, WebP, AVIF, GIF 이미지 또는 MP4, MOV, WebM 영상을 선택해주세요.',
    );
  if (!file.size) throw new Error('비어 있는 파일은 업로드할 수 없어요.');
  if (file.size > (kind === 'image' ? POST_IMAGE_MAX_BYTES : POST_VIDEO_MAX_BYTES))
    throw new Error(
      kind === 'image'
        ? '이미지는 5MB 이하로 업로드해주세요.'
        : '영상은 300MB 이하로 업로드해주세요.',
    );
  return kind;
}
function validUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}
async function request(
  kind: PostMediaKind,
  step: 'presign' | 'complete',
  body: unknown,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const response = await safeFetch<unknown>(`/api/upload/${kind}/${step}`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
  });
  signal.throwIfAborted();
  if (!response.ok) {
    if (response.status === 401) throw new Error('로그인 후 다시 업로드해주세요.');
    if (response.status === 403) throw new Error('파일을 업로드할 권한이 없어요.');
    throw new Error(
      step === 'presign'
        ? '파일 업로드를 준비하지 못했어요. 다시 시도해주세요.'
        : '업로드를 완료하지 못했어요. 다시 시도해주세요.',
    );
  }
  return response.data;
}
async function validateVideoDuration(file: File, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const video = document.createElement('video');
    const source = URL.createObjectURL(file);
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', aborted);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(source);
    };
    const fail = (error: Error) => {
      cleanup();
      reject(error);
    };
    const aborted = () => fail(new DOMException('업로드를 취소했어요.', 'AbortError'));
    const timer = setTimeout(
      () => fail(new Error('영상 정보를 읽지 못했어요. 다른 파일로 다시 시도해주세요.')),
      15_000,
    );
    signal.addEventListener('abort', aborted, { once: true });
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0)
        return fail(new Error('올바른 영상 파일을 선택해주세요.'));
      if (video.duration > 600)
        return fail(new Error('영상은 10분 이하로 업로드해주세요.'));
      cleanup();
      resolve();
    };
    video.onerror = () =>
      fail(new Error('영상 정보를 읽지 못했어요. 지원하는 영상 형식인지 확인해주세요.'));
    video.src = source;
  });
}

export async function uploadPostMedia({
  file,
  signal,
  paywallKey,
  assertCurrent,
}: {
  file: File;
  signal: AbortSignal;
  paywallKey?: string;
  assertCurrent?: () => void;
}): Promise<UploadedPostMedia> {
  const check = () => {
    signal.throwIfAborted();
    assertCurrent?.();
  };
  check();
  const kind = validatePostMediaFile(file);
  if (kind === 'video') await validateVideoDuration(file, signal);
  check();
  const purpose =
    kind === 'image'
      ? 'post_block_image'
      : paywallKey
        ? 'paywall_block_video'
        : 'post_block_video';
  const context = { purpose, ...(paywallKey ? { paywallKey, isProtected: true } : {}) };
  const signed = await request(
    kind,
    'presign',
    {
      contentType: file.type,
      size: file.size,
      extension: (kind === 'image' ? imageExtensions : videoExtensions)[file.type],
      fileName: file.name.slice(0, 255),
      ...context,
    },
    signal,
  );
  check();
  if (
    !isRecord(signed) ||
    typeof signed.fileId !== 'string' ||
    !signed.fileId ||
    typeof signed.key !== 'string' ||
    !signed.key ||
    !validUrl(signed.uploadUrl)
  )
    throw new Error('파일 업로드 주소를 확인하지 못했어요.');
  const stored = await fetch(signed.uploadUrl, {
    method: 'PUT',
    credentials: 'omit',
    headers: { 'Content-Type': file.type },
    body: file,
    signal: AbortSignal.any([signal, AbortSignal.timeout(10 * 60_000)]),
  });
  check();
  if (!stored.ok)
    throw new Error('파일 전송에 실패했어요. 네트워크 연결을 확인해주세요.');
  const completed = await request(
    kind,
    'complete',
    { fileId: signed.fileId, key: signed.key, contentType: file.type, ...context },
    signal,
  );
  check();
  if (
    !isRecord(completed) ||
    completed.fileId !== signed.fileId ||
    !validUrl(completed.url) ||
    completed.status !== 'processing'
  )
    throw new Error('파일 업로드 결과를 확인하지 못했어요.');
  return { fileId: signed.fileId, url: completed.url, status: 'processing' };
}
