import type { ChannelData } from '~/common/types/data.types';
import type {
  PublishPostResult,
  SavePostDraftInput,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { deletePost } from '~/lib/posts/actions/post-actions.api';

/** A complete editor snapshot. Omit channelId only for a personal post. */
export type ComposeDraftInput = Omit<SavePostDraftInput, 'postId' | 'markdown'> & {
  editorDocument: Array<Record<string, unknown>>;
};
export type ComposeChannelsPage = { items: ChannelData[]; cursor: string | null };

export class ComposeRequestError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ComposeRequestError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function requireId(id: string) {
  if (!id.trim() || id.length > 32) throw new TypeError('포스트 ID가 올바르지 않아요.');
}

async function request(
  path: string,
  method: 'GET' | 'POST',
  fallback: string,
  signal?: AbortSignal,
  body?: unknown,
): Promise<unknown> {
  signal?.throwIfAborted();
  const response = await safeFetch<unknown>(path, {
    method,
    credentials: 'include',
    cache: 'no-store',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(60_000)])
      : AbortSignal.timeout(60_000),
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  signal?.throwIfAborted();
  if (!response.ok) {
    const message =
      isRecord(response.data) && isRecord(response.data.error)
        ? response.data.error.message
        : undefined;
    throw new ComposeRequestError(
      response.status === 401
        ? '로그인 후 다시 시도해 주세요.'
        : response.status === 429
          ? '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
          : typeof message === 'string' && message.trim()
            ? message
            : fallback,
      response.status,
    );
  }
  return response.data;
}

function requireBundle(value: unknown): asserts value is Record<string, unknown> {
  if (
    !isRecord(value) ||
    !isRecord(value.filesById) ||
    !isRecord(value.linkPreviewsById) ||
    !isRecord(value.paywallsByKey)
  )
    throw new TypeError('포스트 응답 형식이 올바르지 않아요.');
}

export async function saveComposeDraft(
  input: ComposeDraftInput & { postId?: string },
  signal?: AbortSignal,
): Promise<UpsertPostContentResult> {
  if (input.postId) requireId(input.postId);
  if (!Array.isArray(input.editorDocument))
    throw new TypeError('작성 중인 문서를 확인할 수 없어요.');
  const result = await request(
    '/api/posts/draft',
    'POST',
    '초안을 저장하지 못했어요. 다시 저장해 주세요.',
    signal,
    input,
  );
  requireBundle(result);
  if (
    !isRecord(result.post) ||
    (result.post.type !== 'NOTE' && result.post.type !== 'ARTICLE') ||
    !isRecord(result.draft) ||
    result.post.id !== result.draft.id ||
    typeof result.draft.id !== 'string' ||
    !result.draft.id ||
    typeof result.draft.updatedAt !== 'string' ||
    (input.postId !== undefined && result.draft.id !== input.postId) ||
    !Array.isArray(result.attachments)
  )
    throw new TypeError('초안 저장 응답 형식이 올바르지 않아요.');
  return result as unknown as UpsertPostContentResult;
}

export async function publishComposeDraft(
  postId: string,
  channelId?: string,
  signal?: AbortSignal,
): Promise<PublishPostResult> {
  requireId(postId);
  const query = channelId ? `?${new URLSearchParams({ channelId })}` : '';
  const result = await request(
    `/api/posts/${encodeURIComponent(postId)}${query}`,
    'POST',
    '포스트를 게시하지 못했어요. 다시 시도해 주세요.',
    signal,
  );
  requireBundle(result);
  if (!isRecord(result.post) || result.post.id !== postId)
    throw new TypeError('포스트 게시 응답 형식이 올바르지 않아요.');
  return result as unknown as PublishPostResult;
}

export async function deleteComposeDraft(postId: string, signal?: AbortSignal) {
  await deletePost(postId, signal);
}

export async function listComposeChannels(
  cursor?: string | null,
  signal?: AbortSignal,
): Promise<ComposeChannelsPage> {
  const query = new URLSearchParams({ onlyWritable: 'true', limit: '50' });
  if (cursor) query.set('cursor', cursor);
  const result = await request(
    `/api/channels?${query}`,
    'GET',
    '채널 목록을 불러오지 못했어요.',
    signal,
  );
  if (
    !isRecord(result) ||
    !Array.isArray(result.items) ||
    !result.items.every(
      (item) =>
        isRecord(item) && typeof item.id === 'string' && typeof item.name === 'string',
    ) ||
    !(result.cursor === null || typeof result.cursor === 'string')
  )
    throw new TypeError('채널 목록 응답 형식이 올바르지 않아요.');
  return result as ComposeChannelsPage;
}
