import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';
import {
  parseThreadsPostUrl,
  parseThreadsShareUrl,
} from '~/common/utils/threads-post-url';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';

/** Only a matching, successful server lookup may resolve a legacy Threads share link. */
export function getPostLinkPreviewSourceUrl(
  block: LinkPreviewBlock,
  linkPreviewsById?: RenderLinkPreviewsById,
): string {
  const share = parseThreadsShareUrl(block.url);
  const record = block.linkPreviewId && linkPreviewsById?.[block.linkPreviewId];
  if (!share || !record || record.status !== 'SUCCESS') return block.url;
  if (parseThreadsShareUrl(record.url)?.token !== share.token) return block.url;
  return parseThreadsPostUrl(record.normalizedUrl)?.url ?? block.url;
}
