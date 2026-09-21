import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';

export type DeletePostResponse = { postId: string; status: 'DELETED' };
export type ReportPostResponse = { postId: string; flagId: string; status: 'OPEN' };
export type BlockPostAuthorResponse = { userId: string; blocked: true };

export class PostActionError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'PostActionError';
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function requireId(id: string) {
  if (typeof id !== 'string' || !id.trim() || id.length > 32)
    throw new TypeError(uiText('posts.theRequestedIdIsnTValid_7398e'));
}

function failureMessage(value: unknown, status: number | undefined, fallback: string) {
  if (record(value) && record(value.error) && value.error.path === 'pinLimit.maximum')
    return uiText('posts.youCanPinUpTo5PostsUnpinOneTo_58589');
  if (status === 401) return uiText('posts.pleaseLogInAndTryAgain_52c3a');
  if (status === 429) return uiText('posts.tooManyRequestsPleaseTryAgainShortly_000d4');
  const message = record(value) && record(value.error) ? value.error.message : undefined;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (status === 403) return uiText('posts.youDonTHavePermissionToDoThis_323d5');
  if (status === 404) return uiText('posts.weCouldnTFindThatPostOrUser_0126b');
  return fallback;
}

async function request(
  path: string,
  method: 'POST' | 'DELETE',
  fallback: string,
  signal?: AbortSignal,
  body?: unknown,
): Promise<unknown> {
  signal?.throwIfAborted();
  const timeout = AbortSignal.timeout(15_000);
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal?.throwIfAborted();
  if (!response.ok)
    throw new PostActionError(
      failureMessage(response.data, response.status, fallback),
      response.status,
    );
  return response.data;
}

export async function deletePost(
  postId: string,
  signal?: AbortSignal,
): Promise<DeletePostResponse> {
  requireId(postId);
  const data = await request(
    `/api/posts/${encodeURIComponent(postId)}`,
    'DELETE',
    uiText('posts.weCouldnTDeleteThePostPleaseTryAgain_5d20d'),
    signal,
  );
  if (!record(data) || data.postId !== postId || data.status !== 'DELETED')
    throw new TypeError(uiText('posts.weCouldnTConfirmThePostWasDeleted_a5cc2'));
  return { postId, status: 'DELETED' };
}

export async function reportPost(
  postId: string,
  reason: string,
  signal?: AbortSignal,
): Promise<ReportPostResponse> {
  requireId(postId);
  if (typeof reason !== 'string' || reason.trim().length > 200)
    throw new Error(uiText('posts.pleaseKeepYourReportWithin200Characters_692a0'));
  const normalized = reason.trim();
  const data = await request(
    `/api/posts/${encodeURIComponent(postId)}/flags`,
    'POST',
    uiText('posts.weCouldnTSubmitYourReportPleaseTryAgain_d15ed'),
    signal,
    normalized ? { reason: normalized } : {},
  );
  if (
    !record(data) ||
    data.postId !== postId ||
    typeof data.flagId !== 'string' ||
    !data.flagId ||
    data.status !== 'OPEN'
  )
    throw new TypeError(uiText('posts.weCouldnTConfirmYourPostReport_9d2c0'));
  return { postId, flagId: data.flagId, status: 'OPEN' };
}

export async function blockPostAuthor(
  userId: string,
  signal?: AbortSignal,
): Promise<BlockPostAuthorResponse> {
  requireId(userId);
  const data = await request(
    `/api/users/${encodeURIComponent(userId)}/block`,
    'POST',
    uiText('posts.weCouldnTBlockThisUserPleaseTryAgain_ecf05'),
    signal,
  );
  if (!record(data) || data.userId !== userId || data.blocked !== true)
    throw new TypeError(uiText('posts.weCouldnTConfirmThisUserWasBlocked_d23e0'));
  return { userId, blocked: true };
}

export async function setPostPinned(
  postId: string,
  pinned: boolean,
  signal?: AbortSignal,
) {
  requireId(postId);
  const data = await request(
    `/api/posts/${encodeURIComponent(postId)}/pins`,
    pinned ? 'POST' : 'DELETE',
    uiText('posts.weCouldnTUpdateThePinPleaseTryAgain_e31f0'),
    signal,
    { scope: 'user' },
  );
  if (!record(data) || data.pinned !== pinned)
    throw new TypeError(uiText('posts.weCouldnTConfirmThePinStatus_9f448'));
  return { pinned };
}
