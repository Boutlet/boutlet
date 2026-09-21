import type { SafeAvatar } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { isRecord } from '~/lib/posts/home-posts.dto';

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
export const AVATAR_ACCEPT = Object.keys(extensions).join(',');

export type AvatarCrop = { x: number; y: number; width: number; height: number };

export function validateAvatarFile(file: File): string | null {
  if (!Object.hasOwn(extensions, file.type))
    return uiText('profile.chooseAJpgPngWebpGifOrAvifImage_a2085');
  if (file.size <= 0) return uiText('profile.emptyImagesCanTBeUploaded_b42e9');
  if (file.size > AVATAR_MAX_BYTES)
    return uiText('profile.imagesMustBe5MbOrSmaller_725ee');
  return null;
}

async function requestUpload(
  step: 'presign' | 'complete',
  body: unknown,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const timeout = AbortSignal.timeout(step === 'presign' ? 15_000 : 90_000);
  const response = await safeFetch<unknown>(`/api/upload/avatar/${step}`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, timeout]),
  });
  signal.throwIfAborted();
  if (!response.ok) {
    if (timeout.aborted)
      throw new Error(uiText('profile.avatarProcessingTimedOutPleaseTryAgain_51e0f'));
    if (response.status === 401)
      throw new Error(uiText('profile.pleaseLogInAndTryAgain_bffc1'));
    if (response.status === 403)
      throw new Error(uiText('profile.youDonTHavePermissionToChangeThisAvatar_5afbb'));
    if (response.status === 413)
      throw new Error(uiText('profile.imagesMustBe5MbOrSmaller_725ee'));
    throw new Error(
      step === 'presign'
        ? uiText('profile.weCouldnTPrepareYourAvatarUploadPleaseTryAgain_6e615')
        : uiText('profile.weCouldnTProcessYourAvatarPleaseTryAnotherImage_2dbdf'),
    );
  }
  return response.data;
}

function validUploadUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function uploadAvatar({
  userId,
  file,
  crop,
  signal,
}: {
  userId: string;
  file: File;
  crop: AvatarCrop;
  signal: AbortSignal;
}): Promise<SafeAvatar> {
  signal.throwIfAborted();
  const fileError = validateAvatarFile(file);
  if (fileError) throw new Error(fileError);
  if (!userId.trim() || userId.length > 32)
    throw new Error(uiText('profile.pleaseCheckYourUserDetails_bbdc9'));
  if (
    ![crop.x, crop.y, crop.width, crop.height].every(Number.isFinite) ||
    crop.x < 0 ||
    crop.y < 0 ||
    crop.width < 1 ||
    crop.height < 1
  )
    throw new Error(uiText('profile.pleaseChooseTheCropAreaAgain_2e57b'));
  const roundedCrop = {
    x: Math.round(crop.x),
    y: Math.round(crop.y),
    width: Math.round(crop.width),
    height: Math.round(crop.height),
  };
  const contentType = file.type;
  const presign = await requestUpload(
    'presign',
    {
      contentType,
      size: file.size,
      extension: extensions[contentType],
      originalName: file.name.slice(0, 255),
      targetUserId: userId,
    },
    signal,
  );
  if (
    !isRecord(presign) ||
    typeof presign.fileId !== 'string' ||
    !presign.fileId ||
    presign.fileId.length > 32 ||
    typeof presign.key !== 'string' ||
    !presign.key ||
    presign.key.length > 1024 ||
    !validUploadUrl(presign.uploadUrl)
  )
    throw new Error(uiText('profile.weCouldnTFindTheAvatarUploadUrl_17cbf'));

  signal.throwIfAborted();
  try {
    // Upload the original bytes; the server crops and creates all avatar sizes.
    const response = await fetch(presign.uploadUrl, {
      method: 'PUT',
      credentials: 'omit',
      headers: { 'Content-Type': contentType },
      body: file,
      signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)]),
    });
    signal.throwIfAborted();
    if (!response.ok) throw new Error('storage-upload-failed');
  } catch {
    signal.throwIfAborted();
    throw new Error(
      uiText('profile.weCouldnTUploadYourImageCheckYourConnectionAnd_ff1be'),
    );
  }

  signal.throwIfAborted();
  const completed = await requestUpload(
    'complete',
    {
      fileId: presign.fileId,
      contentType,
      key: presign.key,
      targetUserId: userId,
      crop: roundedCrop,
    },
    signal,
  );
  signal.throwIfAborted();
  const avatar = isRecord(completed) ? completed.avatar : null;
  if (
    !isRecord(avatar) ||
    typeof avatar.id !== 'string' ||
    !avatar.id ||
    avatar.userId !== userId ||
    avatar.fileId !== presign.fileId ||
    avatar.status !== 'READY' ||
    !isRecord(avatar.renderCache)
  )
    throw new Error(
      uiText('profile.weCouldnTConfirmYourUploadedAvatarPleaseTryAgain_2fb3a'),
    );
  return avatar as SafeAvatar;
}
