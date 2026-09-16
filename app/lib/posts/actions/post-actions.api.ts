import { safeFetch } from '~/lib/fetch';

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
    throw new TypeError('요청 대상 ID가 올바르지 않습니다.');
}

function failureMessage(value: unknown, status: number | undefined, fallback: string) {
  if (record(value) && record(value.error) && value.error.path === 'pinLimit.maximum')
    return '포스트는 최대 5개까지 고정할 수 있어요. 기존 고정을 해제한 뒤 다시 시도해주세요.';
  if (status === 401) return '로그인 후 다시 시도해 주세요.';
  if (status === 429) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.';
  const message = record(value) && record(value.error) ? value.error.message : undefined;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (status === 403) return '이 작업을 수행할 권한이 없습니다.';
  if (status === 404) return '게시물 또는 사용자를 찾을 수 없습니다.';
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
    '포스트를 삭제하지 못했어요. 다시 시도해 주세요.',
    signal,
  );
  if (!record(data) || data.postId !== postId || data.status !== 'DELETED')
    throw new TypeError('포스트 삭제 응답 형식이 올바르지 않습니다.');
  return { postId, status: 'DELETED' };
}

export async function reportPost(
  postId: string,
  reason: string,
  signal?: AbortSignal,
): Promise<ReportPostResponse> {
  requireId(postId);
  if (typeof reason !== 'string' || reason.trim().length > 200)
    throw new Error('신고 사유는 200자 이내로 입력해 주세요.');
  const normalized = reason.trim();
  const data = await request(
    `/api/posts/${encodeURIComponent(postId)}/flags`,
    'POST',
    '신고를 접수하지 못했어요. 다시 시도해 주세요.',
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
    throw new TypeError('포스트 신고 응답 형식이 올바르지 않습니다.');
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
    '사용자를 차단하지 못했어요. 다시 시도해 주세요.',
    signal,
  );
  if (!record(data) || data.userId !== userId || data.blocked !== true)
    throw new TypeError('사용자 차단 응답 형식이 올바르지 않습니다.');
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
    '포스트 고정을 변경하지 못했어요. 다시 시도해주세요.',
    signal,
    { scope: 'user' },
  );
  if (!record(data) || data.pinned !== pinned)
    throw new TypeError('포스트 고정 응답 형식이 올바르지 않습니다.');
  return { pinned };
}
