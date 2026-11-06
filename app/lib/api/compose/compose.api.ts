import type { ChoiceDraftContext } from '~/common/choices/participation-choice';
import type { ChannelData } from '~/common/types/data.types';
import type {
  PostEditDataResult,
  PublishPostResult,
  SavePostDraftInput,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { deletePost } from '~/lib/posts/actions/post-actions.api';

/** A complete editor snapshot. Omit channelId only for a personal post. */
export type ComposeDraftInput = Omit<SavePostDraftInput, 'postId' | 'markdown'> & {
  editorDocument: Array<Record<string, unknown>>;
  /** Signal-only metadata participates in the same ordered autosave snapshot. */
  choice?: ChoiceDraftContext | null;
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
  if (!id.trim() || id.length > 32)
    throw new TypeError(uiText('editor.thatPostIdIsnTValid_1e1b3'));
}

async function request(
  path: string,
  method: 'GET' | 'POST' | 'PUT',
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
        ? uiText('editor.pleaseLogInAndTryAgain_52c3a')
        : response.status === 429
          ? uiText('editor.tooManyRequestsPleaseTryAgainShortly_000d4')
          : typeof message === 'string' && message.trim()
            ? message === 'quote-compose-private-channel-required'
              ? uiText('editor.quotePrivateChannelRequired')
              : message === 'quote-compose-private-channel-unwritable'
                ? uiText('editor.quotePrivateChannelUnwritable')
                : message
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
    throw new TypeError(uiText('editor.weCouldnTReadThePostResponse_ca2f2'));
}

export async function saveComposeDraft(
  input: ComposeDraftInput & { postId?: string },
  signal?: AbortSignal,
): Promise<UpsertPostContentResult> {
  if (input.postId) requireId(input.postId);
  if (!Array.isArray(input.editorDocument))
    throw new TypeError(uiText('editor.weCouldnTReadYourCurrentDocument_21274'));
  const result = await request(
    '/api/posts/draft',
    'POST',
    uiText('editor.weCouldnTSaveYourDraftPleaseTryAgain_48924'),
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
    throw new TypeError(uiText('editor.weCouldnTReadTheDraftSaveResponse_7682d'));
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
    uiText('editor.weCouldnTPublishYourPostPleaseTryAgain_f7a5d'),
    signal,
  );
  requireBundle(result);
  if (!isRecord(result.post) || result.post.id !== postId)
    throw new TypeError(uiText('editor.weCouldnTReadThePublishResponse_96acc'));
  return result as unknown as PublishPostResult;
}

export async function deleteComposeDraft(postId: string, signal?: AbortSignal) {
  await deletePost(postId, signal);
}

export async function listComposeChannels(
  cursor?: string | null,
  signal?: AbortSignal,
  publicOnly = false,
): Promise<ComposeChannelsPage> {
  const query = new URLSearchParams({ onlyWritable: 'true', limit: '50' });
  if (cursor) query.set('cursor', cursor);
  const result = await request(
    `/api/channels?${query}`,
    'GET',
    uiText('editor.weCouldnTLoadYourChannels_137af'),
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
    throw new TypeError(uiText('editor.weCouldnTReadTheChannelListResponse_20950'));
  const page = result as ComposeChannelsPage;
  return publicOnly
    ? { ...page, items: page.items.filter((channel) => channel.visibility === 'PUBLIC') }
    : page;
}

export async function getPostEditData(
  postId: string,
  signal?: AbortSignal,
): Promise<PostEditDataResult> {
  requireId(postId);
  const result = await request(
    `/api/posts/${encodeURIComponent(postId)}/edit-data`,
    'GET',
    uiText('editor.weCouldnTLoadThePostToEdit_74fe2'),
    signal,
  );
  requireBundle(result);
  if (result.post === null)
    throw new ComposeRequestError(uiText('editor.weCouldnTFindThePostToEdit_f957c'), 404);
  if (
    !isRecord(result.post) ||
    result.post.id !== postId ||
    typeof result.post.authorId !== 'string' ||
    !isRecord(result.post.document) ||
    !isRecord(result.post.document.structure) ||
    !Array.isArray(result.post.document.structure.blocks) ||
    !Array.isArray(result.attachments)
  )
    throw new TypeError(
      uiText('editor.weCouldnTReadTheEditingDataYourOriginalPost_0133c'),
    );
  return result as unknown as PostEditDataResult;
}

/** Content-only edit: omitted channel/payment/taxonomy fields are preserved by Server. */
export async function updatePostContent(
  input: ComposeDraftInput & { postId?: string },
  signal?: AbortSignal,
): Promise<UpsertPostContentResult> {
  requireId(input.postId ?? '');
  if (!Array.isArray(input.editorDocument))
    throw new TypeError(uiText('editor.weCouldnTReadTheDocumentYouReEditing_efe2c'));
  const result = await request(
    `/api/posts/${encodeURIComponent(input.postId!)}`,
    'PUT',
    uiText('editor.weCouldnTUpdateYourPostPleaseTrySavingAgain_50c86'),
    signal,
    // Empty title tells Server to derive it again from the edited Headings.
    { title: '', editorDocument: input.editorDocument },
  );
  requireBundle(result);
  if (
    !isRecord(result.post) ||
    result.post.id !== input.postId ||
    typeof result.post.type !== 'string' ||
    !isRecord(result.draft) ||
    result.draft.id !== input.postId ||
    typeof result.draft.updatedAt !== 'string'
  )
    throw new TypeError(uiText('editor.weCouldnTReadThePostUpdateResponse_4ef7a'));
  return result as unknown as UpsertPostContentResult;
}
