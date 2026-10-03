import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';
import {
  parseGoogleFormsShareUrl,
  parseGoogleWorkspaceUrl,
} from '~/common/utils/google-workspace-url';
import { parseNotionResolvableUrl, parseNotionUrl } from '~/common/utils/notion-url';
import {
  parseThreadsPostUrl,
  parseThreadsShareUrl,
} from '~/common/utils/threads-post-url';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';

/** Only matching successful metadata can resolve an authored short/share link. */
export function getPostLinkPreviewSourceUrl(
  block: LinkPreviewBlock,
  linkPreviewsById?: RenderLinkPreviewsById,
): string {
  const share = parseThreadsShareUrl(block.url);
  const record = block.linkPreviewId && linkPreviewsById?.[block.linkPreviewId];
  const notionAlias = parseNotionResolvableUrl(block.url);
  if (notionAlias && !parseNotionUrl(block.url)) {
    if (
      !record ||
      record.status !== 'SUCCESS' ||
      parseNotionResolvableUrl(record.url)?.url !== notionAlias.url
    )
      return block.url;
    const resource = parseNotionUrl(record.normalizedUrl);
    if (
      !resource ||
      (notionAlias.documentId && resource.documentId !== notionAlias.documentId)
    )
      return block.url;
    return resource.url;
  }
  const formShare = parseGoogleFormsShareUrl(block.url);
  if (formShare) {
    if (
      !record ||
      record.status !== 'SUCCESS' ||
      parseGoogleFormsShareUrl(record.url)?.token !== formShare.token
    )
      return block.url;
    const resource = parseGoogleWorkspaceUrl(record.normalizedUrl);
    return resource?.service === 'forms' ? resource.url : block.url;
  }
  if (!share || !record || record.status !== 'SUCCESS') return block.url;
  if (parseThreadsShareUrl(record.url)?.token !== share.token) return block.url;
  return parseThreadsPostUrl(record.normalizedUrl)?.url ?? block.url;
}
