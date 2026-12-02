import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import type { ProtectedPaywallContentResponse } from '~/hooks/use-web3/types/protected.types';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { getListSession } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import type { MarketMixedStory } from '~/lib/markets/mixed-feed.types';
import { webSessionGet } from '~/lib/web-session-fetch';

import { isRecord } from './home-posts.dto';
import type { HomePostsResources, HomePostsScope } from './home-posts.types';
import { postCacheFilters } from './home-posts-cache';
import { toPostDetailPage } from './post-detail';

type PostData = InfiniteListData<SafePost | MarketMixedStory, HomePostsResources>;
type PaywallTarget = { postId: string; key: string };

export class PaywallContentUnavailableError extends Error {
  constructor() {
    super('The protected paywall content is unavailable.');
    this.name = 'PaywallContentUnavailableError';
  }
}

function hasTarget(page: PostData['pages'][number], postId: string) {
  return (
    page.items.some((post) =>
      'kind' in post
        ? post.kind === 'post' && post.post.id === postId
        : post.id === postId,
    ) ||
    Object.hasOwn(page.resources.paywallsByPostId, postId) ||
    Object.hasOwn(page.resources.lockedPaywallsByPostId, postId)
  );
}

function isPostData(value: unknown): value is PostData {
  return (
    isRecord(value) &&
    Array.isArray(value.pages) &&
    value.pages.every(
      (page) =>
        isRecord(page) &&
        Array.isArray(page.items) &&
        isRecord(page.resources) &&
        isRecord(page.resources.paywallsByPostId) &&
        isRecord(page.resources.lockedPaywallsByPostId),
    )
  );
}

function authorizedTarget(
  content: ProtectedPaywallContentResponse,
  target: PaywallTarget,
) {
  const paywall = content?.paywallsByKey?.[target.key];
  if (
    !isRecord(paywall) ||
    paywall.key !== target.key ||
    paywall.postId !== target.postId ||
    !isRecord(content.filesById) ||
    !isRecord(content.codeHtmlsById)
  ) {
    throw new PaywallContentUnavailableError();
  }
  return paywall;
}

function restoreWholePostContent(
  items: PostData['pages'][number]['items'],
  post: SafePost,
) {
  const restore = (item: SafePost) =>
    item.id === post.id && item.accessMode === 'PREMIUM'
      ? {
          ...item,
          document: post.document,
          previewText: post.previewText,
          i18n: post.i18n,
          thumbnailFileId: post.thumbnailFileId,
          thumbnailFile: post.thumbnailFile,
        }
      : item;
  return items.map((item) => {
    if (!('kind' in item)) return restore(item);
    if (item.kind !== 'post') return item;
    const restored = restore(item.post);
    return restored === item.post ? item : { ...item, post: restored };
  });
}

/**
 * Capture this at the start of a purchase, before opening the wallet. A late wallet
 * response must never insert paid content into a new account's cache after logout.
 * Resource updates preserve page order and cursors, including when restoring a whole post.
 */
function createPaywallContentActionsInternal(
  client: QueryClient,
  scope: HomePostsScope,
  target: PaywallTarget,
  publicRead = false,
) {
  const { viewerId } = scope;
  const generation = getListSession(client).generation;
  const filters = postCacheFilters({ viewerId });
  const isCurrent = () => {
    const current = getListSession(client);
    return (
      (Boolean(viewerId) || publicRead) &&
      current.generation === generation &&
      (!current.session || current.session.viewerId === viewerId)
    );
  };
  const matches = (value: unknown) =>
    isPostData(value) && value.pages.some((page) => hasTarget(page, target.postId));

  const mergeBundle = async (
    content: ProtectedPaywallContentResponse,
    linkPreviewsById: HomePostsResources['linkPreviewsById'] = {},
    canonicalPost?: SafePost,
  ) => {
    if (!isCurrent()) return false;
    const paywall = authorizedTarget(content, target);
    // A whole-post purchase response grants access but doesn't include the protected
    // PostDocument. Keep the card locked until the canonical GET provides both.
    if (paywall.scope === 'POST') {
      if (!canonicalPost) return false;
      if (canonicalPost.accessMode !== 'PREMIUM' || !canonicalPost.document?.structure)
        throw new PaywallContentUnavailableError();
    }
    // Anonymous refresh accepts only a canonical server response for a scheduled
    // public section. The browser clock never grants access or unmasks content.
    if (
      publicRead &&
      (!paywall.freeUnlockEnabled ||
        !paywall.freeUnlockAt ||
        !Number.isFinite(Date.parse(paywall.freeUnlockAt)))
    ) {
      throw new PaywallContentUnavailableError();
    }

    // An in-flight request made before the purchase can still contain a locked
    // version. Cancel it before publishing the server-confirmed access bundle.
    await client.cancelQueries({
      ...filters,
      predicate: (query) => filters.predicate!(query) && matches(query.state.data),
    });
    if (!isCurrent()) return false;

    let updated = false;
    client.setQueriesData<PostData>(filters, (existing) => {
      if (!isPostData(existing) || !isCurrent()) return existing;
      let changed = false;
      const pages = existing.pages.map((page) => {
        if (!hasTarget(page, target.postId)) return page;
        changed = true;
        const resources = page.resources;
        const previous = resources.paywallsByPostId[target.postId]?.[target.key];
        const locked = { ...resources.lockedPaywallsByPostId[target.postId] };
        // A legacy authorized response can reuse verified metadata for unchanged source text.
        const previousPublic =
          paywall.publicI18n === undefined
            ? [previous, locked[target.key]].find(
                (item) => item?.id === paywall.id && item?.publicI18n,
              )
            : undefined;
        const titleI18n =
          paywall.title === previousPublic?.title && previousPublic?.publicI18n?.title;
        const descriptionI18n =
          paywall.description === previousPublic?.description &&
          previousPublic?.publicI18n?.description;
        const samePrivateSource =
          previous?.id === paywall.id &&
          previous.contentHash === paywall.contentHash &&
          JSON.stringify(previous.structure) === JSON.stringify(paywall.structure);
        delete locked[target.key];
        return {
          ...page,
          ...(canonicalPost &&
            paywall.scope === 'POST' && {
              items: restoreWholePostContent(page.items, canonicalPost),
            }),
          resources: {
            ...resources,
            filesById: { ...resources.filesById, ...content.filesById },
            linkPreviewsById: { ...resources.linkPreviewsById, ...linkPreviewsById },
            codeHtmlsByPostId: {
              ...resources.codeHtmlsByPostId,
              [target.postId]: {
                ...resources.codeHtmlsByPostId[target.postId],
                ...content.codeHtmlsById,
              },
            },
            paywallsByPostId: {
              ...resources.paywallsByPostId,
              [target.postId]: {
                ...resources.paywallsByPostId[target.postId],
                [target.key]: {
                  ...paywall,
                  // Older payment bundles omit private translations. Preserve a
                  // canonical map only while it still belongs to this exact body.
                  ...(paywall.i18nByBlockId === undefined &&
                    samePrivateSource &&
                    previous?.i18nByBlockId !== undefined && {
                      i18nByBlockId: previous.i18nByBlockId,
                    }),
                  ...((titleI18n || descriptionI18n) && {
                    publicI18n: {
                      ...(titleI18n && { title: titleI18n }),
                      ...(descriptionI18n && { description: descriptionI18n }),
                    },
                  }),
                },
              },
            },
            lockedPaywallsByPostId: {
              ...resources.lockedPaywallsByPostId,
              [target.postId]: locked,
            },
          },
        };
      });
      if (!changed) return existing;
      updated = true;
      return { ...existing, pages };
    });
    return updated;
  };

  const refresh = async () => {
    if (!isCurrent()) return false;
    const response = await webSessionGet(
      `/api/posts/${encodeURIComponent(target.postId)}`,
      {
        credentials: 'include',
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
        headers: {
          'X-Boutlet-Comment-Viewer': viewerId ?? 'anonymous',
          [UI_LANGUAGE_HEADER]: scope.language,
        },
      },
    );
    if (!isCurrent()) return false;
    if (!response.ok) throw new PaywallContentUnavailableError();
    const page = toPostDetailPage(response.data, target.postId);

    // Fetch directly instead of fetchInfiniteQuery: a failed/stale canonical
    // response must not replace already-unlocked pages, or recreate a removed one.
    // The detail response also carries i18nByBlockId and refreshed protected media.
    return mergeBundle(
      {
        paywallsByKey: page.resources.paywallsByPostId[target.postId] ?? {},
        filesById: page.resources.filesById,
        codeHtmlsById: page.resources.codeHtmlsByPostId[target.postId] ?? {},
      },
      page.resources.linkPreviewsById,
      page.items[0],
    );
  };

  return {
    isCurrent,
    merge: (content: ProtectedPaywallContentResponse) => mergeBundle(content),
    refresh,
  };
}

export function createPaywallContentActions(
  client: QueryClient,
  scope: HomePostsScope,
  target: PaywallTarget,
) {
  return createPaywallContentActionsInternal(client, scope, target);
}

const publicRefreshes = new WeakMap<QueryClient, Map<string, Promise<boolean>>>();

/** Read-only canonical refresh for scheduled publication, including guests. It
 * cannot merge caller-supplied bundles or request a payment/signature. */
export function createPublicPaywallContentActions(
  client: QueryClient,
  scope: HomePostsScope,
  target: PaywallTarget,
) {
  const actions = createPaywallContentActionsInternal(client, scope, target, true);
  const generation = getListSession(client).generation;
  const key = JSON.stringify([
    scope.viewerId,
    scope.language,
    generation,
    target.postId,
    target.key,
  ]);
  return {
    isCurrent: actions.isCurrent,
    refresh: () => {
      let pending = publicRefreshes.get(client);
      if (!pending) publicRefreshes.set(client, (pending = new Map()));
      const existing = pending.get(key);
      if (existing) return existing;
      const request = actions.refresh().finally(() => {
        if (pending.get(key) === request) pending.delete(key);
      });
      pending.set(key, request);
      return request;
    },
  };
}
