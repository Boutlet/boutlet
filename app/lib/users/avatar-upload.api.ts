import type { SafeAvatar } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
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
    return 'JPG, PNG, WebP, GIF, AVIF 이미지를 선택해주세요.';
  if (file.size <= 0) return '비어 있는 이미지는 업로드할 수 없어요.';
  if (file.size > AVATAR_MAX_BYTES) return '이미지는 5MB 이하로 업로드해주세요.';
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
      throw new Error('아바타 처리 시간이 초과되었어요. 다시 시도해주세요.');
    if (response.status === 401) throw new Error('로그인 후 다시 시도해주세요.');
    if (response.status === 403) throw new Error('아바타를 변경할 권한이 없어요.');
    if (response.status === 413) throw new Error('이미지는 5MB 이하로 업로드해주세요.');
    throw new Error(
      step === 'presign'
        ? '아바타 업로드를 준비하지 못했어요. 다시 시도해주세요.'
        : '아바타 이미지를 처리하지 못했어요. 다른 이미지로 다시 시도해주세요.',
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
    throw new Error('사용자 정보를 확인해주세요.');
  if (
    ![crop.x, crop.y, crop.width, crop.height].every(Number.isFinite) ||
    crop.x < 0 ||
    crop.y < 0 ||
    crop.width < 1 ||
    crop.height < 1
  )
    throw new Error('이미지 자르기 영역을 다시 선택해주세요.');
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
    throw new Error('아바타 업로드 주소를 확인하지 못했어요.');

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
      '이미지 업로드에 실패했어요. 네트워크 연결을 확인하고 다시 시도해주세요.',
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
    throw new Error('완료된 아바타 정보를 확인하지 못했어요. 다시 시도해주세요.');
  return avatar as SafeAvatar;
}
