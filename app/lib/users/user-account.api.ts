import { safeFetch } from '~/lib/fetch';

export function matchesDeletionHandle(handle: string, confirmation: string) {
  return typeof handle === 'string' && handle.length > 0 && confirmation === handle;
}

/** The server identifies the account from its session, never a client-supplied ID. */
export async function deleteAccount(
  handle: string,
  confirmation: string,
  signal: AbortSignal,
): Promise<void> {
  if (!matchesDeletionHandle(handle, confirmation))
    throw new Error('현재 handle을 정확히 입력해주세요.');
  signal.throwIfAborted();
  const response = await safeFetch<unknown>('/api/users/me', {
    method: 'DELETE',
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmation: 'DELETE' }),
    // Account cleanup can run for up to 60 seconds in the existing server transaction.
    signal: AbortSignal.any([signal, AbortSignal.timeout(75_000)]),
  });
  signal.throwIfAborted();
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? '로그인 정보를 확인할 수 없어요. 다시 로그인해주세요.'
        : response.status === 409
          ? '계정 정보가 변경되어 탈퇴하지 못했어요. 다시 확인 후 시도해주세요.'
          : response.status === 403
            ? '회원 탈퇴 요청을 확인할 수 없어요. 페이지를 새로고침한 뒤 다시 시도해주세요.'
            : '회원 탈퇴 결과를 확인하지 못했어요. 잠시 후 다시 확인해주세요.',
    );
  }
  const result = response.data;
  if (
    !result ||
    typeof result !== 'object' ||
    !('deleted' in result) ||
    result.deleted !== true
  )
    throw new Error('회원 탈퇴 결과를 확인하지 못했어요. 잠시 후 다시 확인해주세요.');
}
