import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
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
  if (!kind) throw new Error(uiText('editor.chooseAJpgPngWebpAvifOrGifImageOr_c80e0'));
  if (!file.size) throw new Error(uiText('editor.emptyFilesCanTBeUploaded_698ef'));
  if (file.size > (kind === 'image' ? POST_IMAGE_MAX_BYTES : POST_VIDEO_MAX_BYTES))
    throw new Error(
      kind === 'image'
        ? uiText('editor.imagesMustBe5MbOrSmaller_725ee')
        : uiText('editor.videosMustBe300MbOrSmaller_54a4e'),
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
    if (response.status === 401)
      throw new Error(uiText('editor.pleaseLogInBeforeUploadingAgain_a2299'));
    if (response.status === 403)
      throw new Error(uiText('editor.youDonTHavePermissionToUploadFiles_205ed'));
    throw new Error(
      step === 'presign'
        ? uiText('editor.weCouldnTPrepareTheUploadPleaseTryAgain_1e6a8')
        : uiText('editor.weCouldnTFinishTheUploadPleaseTryAgain_524a1'),
    );
  }
  return response.data;
}
export type PostMediaUploadTransport = typeof request;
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
    const aborted = () =>
      fail(new DOMException(uiText('editor.uploadCancelled_032c6'), 'AbortError'));
    const timer = setTimeout(
      () =>
        fail(
          new Error(uiText('editor.weCouldnTReadTheVideoDetailsPleaseTryAnother_82390')),
        ),
      15_000,
    );
    signal.addEventListener('abort', aborted, { once: true });
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0)
        return fail(new Error(uiText('editor.pleaseChooseAValidVideoFile_c4a21')));
      if (video.duration > 600)
        return fail(new Error(uiText('editor.videosMustBe10MinutesOrShorter_46e33')));
      cleanup();
      resolve();
    };
    video.onerror = () =>
      fail(new Error(uiText('editor.weCouldnTReadTheVideoDetailsPleaseCheckThe_2ff3f')));
    video.src = source;
  });
}

export async function uploadPostMedia({
  file,
  signal,
  paywallKey,
  assertCurrent,
  transport = request,
}: {
  file: File;
  signal: AbortSignal;
  paywallKey?: string;
  assertCurrent?: () => void;
  transport?: PostMediaUploadTransport;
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
  const signed = await transport(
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
    throw new Error(uiText('editor.weCouldnTFindTheUploadUrl_b46d8'));
  const stored = await fetch(signed.uploadUrl, {
    method: 'PUT',
    credentials: 'omit',
    headers: { 'Content-Type': file.type },
    body: file,
    signal: AbortSignal.any([signal, AbortSignal.timeout(10 * 60_000)]),
  });
  check();
  if (!stored.ok)
    throw new Error(
      uiText('editor.weCouldnTSendYourFilePleaseCheckYourConnection_1edb7'),
    );
  const completed = await transport(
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
    throw new Error(uiText('editor.weCouldnTConfirmTheUploadResult_42c58'));
  return { fileId: signed.fileId, url: completed.url, status: 'processing' };
}
