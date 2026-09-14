import type { ReactionKind } from '@prisma/client';

import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { safeFetch } from '~/lib/fetch';
import { REACTION_KINDS } from '~/lib/posts/reactions/reaction-meta';

import type {
  CommentAuthor,
  CommentDTO,
  CommentsPage,
  CreateCommentInput,
  DeleteCommentResult,
} from './comments.types';

export const COMMENT_VIEWER_HEADER = 'X-Boutlet-Comment-Viewer';
export const COMMENTS_PAGE_SIZE = 40;
export const REPLIES_PAGE_SIZE = 5;
export class CommentSessionChangedError extends Error {
  constructor() {
    super('계정 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.');
    this.name = 'CommentSessionChangedError';
  }
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new TypeError('댓글 응답 형식이 올바르지 않습니다.');
  return value as Record<string, unknown>;
}
function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}
function optionalCount(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new TypeError('댓글 수 응답 형식이 올바르지 않습니다.');
  return value;
}
function date(value: unknown): string {
  const result = value instanceof Date ? value.toISOString() : value;
  if (typeof result !== 'string' || !Number.isFinite(Date.parse(result)))
    throw new TypeError('댓글 날짜 형식이 올바르지 않습니다.');
  return result;
}
export function parseCommentAuthor(value: unknown): CommentAuthor | null {
  if (value == null) return null;
  const author = record(value);
  if (typeof author.id !== 'string') throw new TypeError('댓글 작성자가 없습니다.');
  const avatar = author.currentAvatar == null ? null : record(author.currentAvatar);
  const renderCache = avatar?.renderCache;
  return {
    id: author.id,
    displayName: typeof author.displayName === 'string' ? author.displayName : null,
    handle: typeof author.handle === 'string' ? author.handle : null,
    kind: typeof author.kind === 'string' ? author.kind : undefined,
    currentAvatar: avatar
      ? {
          renderCache:
            renderCache && typeof renderCache === 'object' && !Array.isArray(renderCache)
              ? (renderCache as AvatarRenderCache)
              : null,
        }
      : null,
  };
}
export function parseComment(value: unknown, postId: string): CommentDTO {
  const data = record(value);
  if (
    typeof data.id !== 'string' ||
    !data.id ||
    data.postId !== postId ||
    typeof data.content !== 'string' ||
    !['ACTIVE', 'HIDDEN', 'DELETED'].includes(String(data.status))
  )
    throw new TypeError('댓글 응답 형식이 올바르지 않습니다.');
  const reactions: CommentDTO['reactions'] = [];
  const seen = new Set<string>();
  if (!Array.isArray(data.reactions))
    throw new TypeError('댓글 반응 형식이 올바르지 않습니다.');
  for (const raw of data.reactions) {
    const item = record(raw);
    if (
      typeof item.userId !== 'string' ||
      !REACTION_KINDS.includes(item.kind as ReactionKind)
    )
      throw new TypeError('댓글 반응 형식이 올바르지 않습니다.');
    const key = JSON.stringify([item.userId, item.kind]);
    if (!seen.has(key))
      reactions.push({ userId: item.userId, kind: item.kind as ReactionKind });
    seen.add(key);
  }
  return {
    id: data.id,
    postId,
    authorId: typeof data.authorId === 'string' ? data.authorId : null,
    parentCommentId:
      typeof data.parentCommentId === 'string' ? data.parentCommentId : null,
    author: parseCommentAuthor(data.author),
    content: data.content,
    status: data.status as CommentDTO['status'],
    createdAt: date(data.createdAt),
    updatedAt: date(data.updatedAt),
    editedAt: data.editedAt == null ? null : date(data.editedAt),
    replyCount: count(data.replyCount),
    reactionCount: reactions.length,
    postCommentCount: optionalCount(data.postCommentCount),
    parentReplyCount: optionalCount(data.parentReplyCount),
    reactions,
    replies: Array.isArray(data.replies)
      ? data.replies.map((reply) => parseComment(reply, postId))
      : [],
  };
}
export function parseCommentsPage(value: unknown, postId: string): CommentsPage {
  const data = record(value);
  if (
    !Array.isArray(data.items) ||
    !(data.cursor === null || (typeof data.cursor === 'string' && data.cursor.length > 0))
  )
    throw new TypeError('댓글 목록 형식이 올바르지 않습니다.');
  return {
    items: data.items.map((item) => parseComment(item, postId)),
    cursor: data.cursor as string | null,
  };
}
export function normalizeCommentInput(content: string): string {
  if (typeof content !== 'string' || Array.from(content).length > 400)
    throw new Error('댓글은 400자 이내로 입력해 주세요.');
  const normalized = content
    .replace(/\r\n?/g, '\n')
    .trim()
    .replace(/\n{3,}/g, '\n\n');
  if (!normalized) throw new Error('댓글 내용을 입력해 주세요.');
  return normalized;
}
async function request(
  path: string,
  viewerId: string | null,
  signal: AbortSignal,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    idempotencyKey?: string;
  } = {},
): Promise<unknown> {
  signal.throwIfAborted();
  const method = options.method ?? 'GET';
  if (method !== 'GET' && !viewerId) throw new Error('로그인 후 이용해 주세요.');
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    headers: {
      [COMMENT_VIEWER_HEADER]: viewerId ?? 'anonymous',
      ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
      ...(options.idempotencyKey && { 'Idempotency-Key': options.idempotencyKey }),
    },
    ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
  });
  signal.throwIfAborted();
  if (response.ok === false) {
    if (
      response.status === 401 ||
      (response.status === 409 &&
        response.data &&
        typeof response.data === 'object' &&
        'code' in response.data &&
        response.data.code === 'COMMENT_VIEWER_CHANGED')
    )
      throw new CommentSessionChangedError();
    if (response.status === 429)
      throw new Error('댓글을 너무 빠르게 작성했어요. 잠시 후 다시 시도해 주세요.');
    if (response.status === 403) throw new Error('이 작업을 수행할 권한이 없습니다.');
    if (response.status === 404) throw new Error('게시물 또는 댓글을 찾을 수 없습니다.');
    if (response.cause) throw new Error('연결을 확인한 후 다시 시도해 주세요.');
    throw new Error('댓글 요청을 처리하지 못했어요. 다시 시도해 주세요.');
  }
  return response.data;
}
const base = (postId: string) => `/api/posts/${encodeURIComponent(postId)}/comments`;
export async function fetchCommentsPage(
  postId: string,
  viewerId: string | null,
  signal: AbortSignal,
  options: { parentCommentId?: string; cursor?: string | null } = {},
): Promise<CommentsPage> {
  const parent = options.parentCommentId;
  const query = new URLSearchParams({
    orderBy: 'asc',
    limit: String(parent ? REPLIES_PAGE_SIZE : COMMENTS_PAGE_SIZE),
  });
  if (options.cursor) query.set('cursor', options.cursor);
  const path = parent
    ? `${base(postId)}/${encodeURIComponent(parent)}/replies`
    : base(postId);
  const page = parseCommentsPage(
    await request(`${path}?${query}`, viewerId, signal),
    postId,
  );
  if (page.items.some((item) => item.parentCommentId !== (parent ?? null)))
    throw new TypeError('댓글 스레드가 올바르지 않습니다.');
  if (options.cursor && page.cursor === options.cursor)
    throw new TypeError('댓글 페이지 커서가 진행되지 않습니다.');
  return page;
}
export async function createPostComment(
  postId: string,
  viewerId: string | null,
  input: CreateCommentInput,
  key: string,
  signal: AbortSignal,
) {
  if (!key) throw new TypeError('댓글 요청 ID가 없습니다.');
  const result = parseComment(
    await request(base(postId), viewerId, signal, {
      method: 'POST',
      body: {
        content: normalizeCommentInput(input.content),
        ...(input.parentCommentId && { parentCommentId: input.parentCommentId }),
      },
      idempotencyKey: key,
    }),
    postId,
  );
  if (result.parentCommentId !== (input.parentCommentId ?? null))
    throw new TypeError('작성한 댓글 스레드가 일치하지 않습니다.');
  return result;
}
export async function updatePostComment(
  postId: string,
  viewerId: string | null,
  id: string,
  content: string,
  signal: AbortSignal,
) {
  const result = parseComment(
    await request(`${base(postId)}/${encodeURIComponent(id)}`, viewerId, signal, {
      method: 'PUT',
      body: { content: normalizeCommentInput(content) },
    }),
    postId,
  );
  if (result.id !== id) throw new TypeError('수정한 댓글이 일치하지 않습니다.');
  return result;
}
export async function deletePostComment(
  postId: string,
  viewerId: string | null,
  id: string,
  signal: AbortSignal,
): Promise<DeleteCommentResult> {
  const data = record(
    await request(`${base(postId)}/${encodeURIComponent(id)}`, viewerId, signal, {
      method: 'DELETE',
    }),
  );
  if (
    data.commentId !== id ||
    !Array.isArray(data.deletedCommentIds) ||
    !data.deletedCommentIds.every((item) => typeof item === 'string') ||
    typeof data.deletedCount !== 'number' ||
    data.deletedCount !== data.deletedCommentIds.length
  )
    throw new TypeError('댓글 삭제 응답 형식이 올바르지 않습니다.');
  return {
    commentId: id,
    deletedCommentIds: data.deletedCommentIds,
    deletedCount: data.deletedCount,
    postCommentCount: optionalCount(data.postCommentCount),
  };
}
export async function changeCommentReaction(
  postId: string,
  viewerId: string | null,
  id: string,
  kind: ReactionKind,
  selected: boolean,
  signal: AbortSignal,
): Promise<void> {
  if (!REACTION_KINDS.includes(kind)) throw new TypeError('알 수 없는 댓글 반응입니다.');
  const data = record(
    await request(
      `${base(postId)}/${encodeURIComponent(id)}/reactions?kind=${encodeURIComponent(kind)}`,
      viewerId,
      signal,
      { method: selected ? 'POST' : 'DELETE' },
    ),
  );
  if (typeof data[selected ? 'added' : 'removed'] !== 'boolean')
    throw new TypeError('댓글 반응 응답 형식이 올바르지 않습니다.');
}
export async function flagPostComment(
  postId: string,
  viewerId: string | null,
  id: string,
  reason: string | undefined,
  signal: AbortSignal,
): Promise<void> {
  if (reason && Array.from(reason).length > 200)
    throw new Error('신고 사유는 200자 이내로 입력해 주세요.');
  const data = record(
    await request(`${base(postId)}/${encodeURIComponent(id)}/flags`, viewerId, signal, {
      method: 'POST',
      body: reason ? { reason } : {},
    }),
  );
  if (data.commentId !== id || typeof data.flagId !== 'string')
    throw new TypeError('댓글 신고 응답 형식이 올바르지 않습니다.');
}
export async function findMentionUsers(
  query: string,
  signal = new AbortController().signal,
): Promise<CommentAuthor[]> {
  if (!query || query.length > 32) return [];
  const data = record(
    await request(
      `/api/posts/mention/users?${new URLSearchParams({ handle: query, limit: '5' })}`,
      null,
      signal,
    ),
  );
  if (!Array.isArray(data.items))
    throw new TypeError('유저 검색 응답 형식이 올바르지 않습니다.');
  return data.items
    .map(parseCommentAuthor)
    .filter((author): author is CommentAuthor => author !== null);
}
