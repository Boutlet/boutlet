import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';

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
    throw new Error(uiText('profile.pleaseEnterYourCurrentHandleExactly_72677'));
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
        ? uiText('profile.weCouldnTVerifyYourLoginPleaseLogInAgain_21f52')
        : response.status === 409
          ? uiText('profile.yourAccountHasChangedSoWeCouldnTDeleteIt_8584c')
          : response.status === 403
            ? uiText('profile.weCouldnTVerifyTheDeletionRequestRefreshThePage_ccef5')
            : uiText('profile.weCouldnTConfirmYourAccountWasDeletedPleaseCheck_203a1'),
    );
  }
  const result = response.data;
  if (
    !result ||
    typeof result !== 'object' ||
    !('deleted' in result) ||
    result.deleted !== true
  )
    throw new Error(
      uiText('profile.weCouldnTConfirmYourAccountWasDeletedPleaseCheck_203a1'),
    );
}
