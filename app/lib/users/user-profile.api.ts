import { CONTAINS_HANGUL_JAMO_REGEX, USER_NAME_REGEX } from '~/common/regex';
import type { SafeAvatar, UserPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { isRecord } from '~/lib/posts/home-posts.dto';

export function profileValidation(displayName: string, bio: string) {
  const name = displayName.trim();
  if (
    name.length < 2 ||
    name.length > 20 ||
    !USER_NAME_REGEX.test(name) ||
    CONTAINS_HANGUL_JAMO_REGEX.test(name)
  )
    return '표시 이름은 문자로 시작하는 2~20자의 문자·숫자로 입력해주세요. 공백·특수문자·자음·모음 단독 사용은 불가능해요.';
  if (bio.trim().length > 200) return '소개는 200자 이내로 입력해주세요.';
  return null;
}
async function profileRequest(
  path: string,
  method: 'GET' | 'PUT',
  signal: AbortSignal,
  body?: unknown,
) {
  signal.throwIfAborted();
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal.throwIfAborted();
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? '로그인 후 다시 시도해주세요.'
        : response.status === 403
          ? '프로필을 수정할 권한이 없어요.'
          : '프로필 요청을 처리하지 못했어요. 다시 시도해주세요.',
    );
  return response.data;
}
export async function listProfileAvatars(
  userId: string,
  signal: AbortSignal,
): Promise<SafeAvatar[]> {
  const data = await profileRequest(
    `/api/users/${encodeURIComponent(userId)}/avatars`,
    'GET',
    signal,
  );
  if (
    !Array.isArray(data) ||
    data.some(
      (item) => !isRecord(item) || typeof item.id !== 'string' || item.userId !== userId,
    )
  )
    throw new Error('아바타 목록을 확인하지 못했어요.');
  return data as SafeAvatar[];
}
export async function updateProfile(
  userId: string,
  input: { displayName: string; bio: string; avatarId: string | null },
  signal: AbortSignal,
): Promise<UserPreview> {
  const error = profileValidation(input.displayName, input.bio);
  if (error) throw new Error(error);
  const data = await profileRequest(
    `/api/users/${encodeURIComponent(userId)}/profile`,
    'PUT',
    signal,
    {
      ...input,
      displayName: input.displayName.trim(),
      bio: input.bio.trim(),
    },
  );
  if (
    !isRecord(data) ||
    data.id !== userId ||
    typeof data.displayName !== 'string' ||
    typeof data.handle !== 'string'
  )
    throw new Error('프로필 수정 결과를 확인하지 못했어요.');
  return data as UserPreview;
}
