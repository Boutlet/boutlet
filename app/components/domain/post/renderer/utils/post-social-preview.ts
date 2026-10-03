import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import {
  buildInstagramPostUrl,
  parseInstagramPostUrl,
} from '~/common/utils/instagram-post-url';
import {
  buildThreadsPostUrl,
  parseThreadsPostUrl,
} from '~/common/utils/threads-post-url';
import { buildXPostUrl, parseXPostUrl } from '~/common/utils/x-post-url';
import type { SocialEmbedPreviewState } from '~/components/ui/patterns/social-embed/social-embed.types';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';
import { getPostLinkPreviewSourceUrl } from './post-link-preview-source';

/** Current and legacy social widgets share read/expansion state, without changing block cost. */
export function getSocialPostPreviewSource(
  block: PostBlock,
  linkPreviewsById?: RenderLinkPreviewsById,
) {
  if (block.type !== 'linkPreview' && block.type !== 'embed') return null;
  const url =
    block.type === 'linkPreview'
      ? getPostLinkPreviewSourceUrl(block, linkPreviewsById)
      : block.provider === 'x'
        ? (block.url ?? (block.statusId && buildXPostUrl(block.statusId)))
        : block.provider === 'threads'
          ? (block.url ?? (block.shortcode && buildThreadsPostUrl(block.shortcode)))
          : block.provider === 'instagram'
            ? (block.url ??
              (block.shortcode &&
                buildInstagramPostUrl(block.shortcode, block.instagramKind)))
            : undefined;
  if (!url) return null;
  if (block.type === 'linkPreview' || block.provider === 'x') {
    const post = parseXPostUrl(url);
    if (post)
      return {
        blockId: block.id,
        provider: 'x' as const,
        url: post.url,
        title: block.title,
      };
  }
  if (block.type === 'linkPreview' || block.provider === 'threads') {
    const post = parseThreadsPostUrl(url);
    if (post)
      return {
        blockId: block.id,
        provider: 'threads' as const,
        url: post.url,
        title: block.title,
      };
  }
  if (block.type === 'linkPreview' || block.provider === 'instagram') {
    const post = parseInstagramPostUrl(url);
    if (post)
      return {
        blockId: block.id,
        provider: 'instagram' as const,
        url: post.url,
        title: block.title,
      };
  }
  return null;
}

export function summarizeSocialPostPreviews(
  blockIds: string[],
  states: ReadonlyMap<string, SocialEmbedPreviewState>,
) {
  let pending = false;
  let truncated = false;
  for (const blockId of blockIds) {
    const state = states.get(blockId);
    // Do not consider a lazy widget read before its first state arrives.
    pending ||= state?.pending ?? true;
    truncated ||= state?.truncated ?? false;
  }
  return { pending, truncated };
}

export type SocialPostPreviewSnapshot = {
  scope: object;
  states: ReadonlyMap<string, SocialEmbedPreviewState>;
};

/** A previous widget generation must never replace the current document's read state. */
export function updateSocialPostPreviewSnapshot(
  previous: SocialPostPreviewSnapshot | null,
  scope: object,
  activeScope: object,
  blockId: string,
  state: SocialEmbedPreviewState,
): SocialPostPreviewSnapshot | null {
  if (activeScope !== scope) return previous;
  const states = previous?.scope === scope ? previous.states : new Map();
  const current = states.get(blockId);
  if (
    previous?.scope === scope &&
    current?.pending === state.pending &&
    current.truncated === state.truncated
  ) {
    return previous;
  }
  const next = new Map(states);
  next.set(blockId, state);
  return { scope, states: next };
}
