import { CONTAINS_HANGUL_JAMO_REGEX, USER_NAME_REGEX } from '~/common/regex';
import type { SafeAvatar, UserPreview } from '~/common/types/data.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { isRecord } from '~/lib/posts/home-posts.dto';

export function profileValidation(displayName: string, bio: string) {
  const name = displayName.trim();
  if (
    name.length < 2 ||
    name.length > 20 ||
    !USER_NAME_REGEX.test(name) ||
    CONTAINS_HANGUL_JAMO_REGEX.test(name)
  )
    return uiText('profile.use220LettersOrNumbersStartingWithALetter_ac11f');
  if (bio.trim().length > 200)
    return uiText('profile.pleaseKeepYourBioWithin200Characters_444b1');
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
        ? uiText('profile.pleaseLogInAndTryAgain_bffc1')
        : response.status === 403
          ? uiText('profile.youDonTHavePermissionToEditThisProfile_51392')
          : uiText('profile.weCouldnTUpdateYourProfilePleaseTryAgain_c8551'),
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
    throw new Error(uiText('profile.weCouldnTLoadYourAvatars_83a39'));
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
    throw new Error(uiText('profile.weCouldnTConfirmYourProfileUpdate_fb25f'));
  return data as UserPreview;
}
