import type { ChannelPreview } from '~/common/types/data.types';
import type { PostQuote } from '~/common/types/post-bout-context.types';
import type {
  DraftBundleResult,
  PublishPostResult,
  UpsertPostContentResult,
} from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import type { ComposeDraftDependencies } from '~/lib/posts/compose/compose-draft-controller';

import { ComposeRequestError } from './compose.api';

export type QuoteComposeContext = {
  quotePostId: string;
  quote: PostQuote;
  initialChannel: ChannelPreview | null;
  /** Private sources can only be quoted back into their own channel. */
  requiredChannelId?: string | null;
  destinationFallback?: 'SOURCE_CHANNEL_UNWRITABLE' | 'DRAFT_CHANNEL_UNWRITABLE' | null;
  bundle: DraftBundleResult;
  slot: { id?: string; revision: number; postId: string | null };
};
const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(value);

/** Reject foreign source/draft identities before restoring any private editor state. */
export function isQuoteComposeContext(value: unknown): value is QuoteComposeContext {
  if (
    !record(value) ||
    !id(value.quotePostId) ||
    !record(value.slot) ||
    !Number.isSafeInteger(value.slot.revision) ||
    (value.slot.revision as number) < 0 ||
    !(value.slot.postId === null || id(value.slot.postId)) ||
    !record(value.bundle) ||
    !record(value.bundle.filesById) ||
    !record(value.bundle.linkPreviewsById) ||
    !record(value.bundle.paywallsByKey) ||
    !Array.isArray(value.bundle.attachments) ||
    !record(value.quote)
  )
    return false;
  if (
    value.destinationFallback !== undefined &&
    value.destinationFallback !== null &&
    !['SOURCE_CHANNEL_UNWRITABLE', 'DRAFT_CHANNEL_UNWRITABLE'].includes(
      String(value.destinationFallback),
    )
  )
    return false;
  const quote = value.quote;
  if (
    (quote.accessStatus !== undefined && quote.accessStatus !== 'AVAILABLE') ||
    quote.id !== value.quotePostId ||
    !['POST', 'BOUT', 'MISSION', 'SIGNAL'].includes(String(quote.kind)) ||
    typeof quote.lang !== 'string' ||
    !(quote.title === null || typeof quote.title === 'string') ||
    !(quote.previewText === null || typeof quote.previewText === 'string') ||
    !(quote.publishedAt === null || typeof quote.publishedAt === 'string') ||
    (quote.publicationOrigin !== undefined &&
      !['PLATFORM_PREPARED', 'COMMUNITY_PROMOTED', 'USER_CREATED'].includes(
        String(quote.publicationOrigin),
      )) ||
    (quote.authorPresentation !== undefined &&
      !['NONE', 'PROFILE'].includes(String(quote.authorPresentation)))
  )
    return false;
  if (
    quote.author !== null &&
    (!record(quote.author) ||
      typeof quote.author.displayName !== 'string' ||
      typeof quote.author.handle !== 'string')
  )
    return false;
  if (
    quote.thumbnail !== null &&
    (!record(quote.thumbnail) || typeof quote.thumbnail.url !== 'string')
  )
    return false;
  if (
    value.bundle.draft === null
      ? value.slot.postId !== null
      : !record(value.bundle.draft) ||
        value.bundle.draft.id !== value.slot.postId ||
        !record(value.bundle.draft.document)
  )
    return false;
  if (
    value.requiredChannelId !== undefined &&
    value.requiredChannelId !== null &&
    !id(value.requiredChannelId)
  )
    return false;
  const requiredChannelId = value.requiredChannelId ?? null;
  if (
    value.initialChannel !== null &&
    (!record(value.initialChannel) ||
      !id(value.initialChannel.id) ||
      typeof value.initialChannel.slug !== 'string' ||
      (requiredChannelId
        ? value.initialChannel.visibility !== 'PRIVATE' ||
          value.initialChannel.id !== requiredChannelId
        : value.initialChannel.visibility !== 'PUBLIC'))
  )
    return false;
  if (requiredChannelId && value.initialChannel === null) return false;
  return true;
}

export class QuoteComposeRequestError extends ComposeRequestError {
  constructor(
    public readonly code: unknown,
    status?: number,
  ) {
    super(quoteComposeError(code), status);
    this.name = 'QuoteComposeRequestError';
  }
}
export function quoteComposeError(code: unknown): string {
  switch (code) {
    case 'quote-compose-conflict':
    case 'quote-compose-idempotency-mismatch':
    case 'quote-compose-published-post-unavailable':
    case 'quote-already-published':
      return uiText('editor.quoteDraftConflict');
    case 'quote-compose-channel-unavailable':
      return uiText('editor.quoteChannelUnavailable');
    case 'quote-compose-private-channel-required':
      return uiText('editor.quotePrivateChannelRequired');
    case 'quote-compose-private-channel-unwritable':
      return uiText('editor.quotePrivateChannelUnwritable');
    case 'quote-compose-target-unavailable':
    case 'quote-source-unavailable':
      return uiText('editor.quoteTargetUnavailable');
    case 'quote-compose-empty-content':
    case 'signal-compose-empty-content':
      return uiText('editor.quoteEmptyContent');
    case 'quote-compose-media-not-ready':
    case 'signal-compose-media-not-ready':
      return uiText('editor.signalMediaNotReady');
    case 'quote-compose-free-content-required':
    case 'signal-compose-free-content-required':
      return uiText('editor.quoteFreeContentRequired');
    case 'quote-compose-unavailable':
      return uiText('editor.quoteComposeUnavailable');
    default:
      return uiText('editor.quoteActionFailed');
  }
}

/** Route failures distinguish source access, destination access and draft conflicts. */
export function quoteComposeRouteErrorKey(status: number, code: unknown) {
  if (status >= 500) return 'editor.quoteComposeUnavailable' as const;
  if (status === 401) return 'editor.pleaseLogInAndTryAgain_52c3a' as const;
  switch (code) {
    case 'quote-compose-target-unavailable':
    case 'quote-source-unavailable':
      return 'editor.quoteTargetUnavailable' as const;
    case 'quote-compose-channel-unavailable':
      return 'editor.quoteChannelUnavailable' as const;
    case 'quote-compose-private-channel-required':
      return 'editor.quotePrivateChannelRequired' as const;
    case 'quote-compose-private-channel-unwritable':
      return 'editor.quotePrivateChannelUnwritable' as const;
    case 'quote-compose-conflict':
    case 'quote-compose-idempotency-mismatch':
    case 'quote-compose-draft-not-found':
    case 'quote-compose-published-post-unavailable':
      return 'editor.quoteDraftConflict' as const;
  }
  if (status === 404) return 'editor.quoteTargetUnavailable' as const;
  if (status === 403) return 'editor.quoteChannelUnavailable' as const;
  if (status === 409) return 'editor.quoteDraftConflict' as const;
  return 'editor.quoteActionFailed' as const;
}
async function request(path: string, body: unknown, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const response = await safeFetch<unknown>(`/api/posts/quote-compose/${path}`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(60_000)])
      : AbortSignal.timeout(60_000),
  });
  signal?.throwIfAborted();
  if (!response.ok) {
    const value = response.data;
    const message =
      record(value) && record(value.error)
        ? value.error.message
        : record(value)
          ? value.message
          : undefined;
    if (response.status === 401)
      throw new ComposeRequestError(
        uiText('editor.pleaseLogInAndTryAgain_52c3a'),
        response.status,
      );
    throw new QuoteComposeRequestError(message, response.status);
  }
  if (!record(response.data)) throw new TypeError(uiText('editor.quoteActionFailed'));
  return response.data;
}
function slotRevision(result: Record<string, unknown>, previous: number): number {
  if (
    !record(result.slot) ||
    !Number.isSafeInteger(result.slot.revision) ||
    (result.slot.revision as number) <= previous
  )
    throw new TypeError(uiText('editor.quoteActionFailed'));
  return result.slot.revision as number;
}

/** One adapter per source. Publication retry keys survive failures and rotate after saves. */
export function createQuoteComposePersistence(
  quotePostId: string,
  initialRevision: number,
  requiredChannelId: string | null = null,
): ComposeDraftDependencies & {
  setRequiredChannelId: (channelId: string | null) => void;
} {
  let revision = initialRevision;
  const keys = new Map<string, string>();
  const assertDestination = (channelId: string | null | undefined) => {
    if (requiredChannelId && channelId !== requiredChannelId)
      throw new QuoteComposeRequestError('quote-compose-private-channel-required', 403);
  };
  return {
    setRequiredChannelId(channelId) {
      requiredChannelId = channelId;
    },
    async save(input, signal) {
      assertDestination(input.channelId);
      const { accessMode: _access, ...content } = input;
      const result = await request(
        'draft',
        {
          ...content,
          quotePostId,
          channelId: input.channelId ?? null,
          expectedRevision: revision,
        },
        signal,
      );
      if (
        !record(result.post) ||
        !['NOTE', 'ARTICLE'].includes(String(result.post.type)) ||
        !record(result.draft) ||
        !id(result.draft.id) ||
        typeof result.draft.updatedAt !== 'string' ||
        result.post.id !== result.draft.id ||
        (input.postId && result.draft.id !== input.postId) ||
        !record(result.slot) ||
        result.slot.postId !== result.draft.id ||
        !record(result.filesById) ||
        !record(result.linkPreviewsById) ||
        !record(result.paywallsByKey) ||
        !Array.isArray(result.attachments)
      )
        throw new TypeError(uiText('editor.quoteActionFailed'));
      revision = slotRevision(result, revision);
      return result as unknown as UpsertPostContentResult;
    },
    async publish(postId, channelId, signal) {
      assertDestination(channelId);
      const action = `${postId}:${revision}`;
      let key = keys.get(action);
      if (!key) {
        key = crypto.randomUUID();
        keys.set(action, key);
      }
      const result = await request(
        'publish',
        {
          quotePostId,
          postId,
          channelId: channelId ?? null,
          expectedRevision: revision,
          idempotencyKey: key,
        },
        signal,
      );
      if (!record(result.post) || result.post.id !== postId || !record(result.filesById))
        throw new TypeError(uiText('editor.quoteActionFailed'));
      return result as unknown as PublishPostResult;
    },
    async remove(postId, signal) {
      const result = await request(
        'discard',
        {
          quotePostId,
          postId,
          expectedRevision: revision,
        },
        signal,
      );
      if (!record(result.slot) || result.slot.postId !== null)
        throw new TypeError(uiText('editor.quoteActionFailed'));
      revision = slotRevision(result, revision);
    },
  };
}
