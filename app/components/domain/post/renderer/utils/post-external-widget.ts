import type { PostBlock } from '~/common/types/post-blocks-v1.types';
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { parseNotionUrl } from '~/common/utils/notion-url';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { buildYouTubeWatchUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';
import { getPostLinkPreviewSourceUrl } from './post-link-preview-source';
import { getSocialPostPreviewSource } from './post-social-preview';

/** Match actual widgets, including legacy cards resolved through verified share metadata. */
export function isPostExternalWidget(
  block: PostBlock,
  linkPreviewsById?: RenderLinkPreviewsById,
): boolean {
  if (block.type === 'linkPreview') {
    const url = getPostLinkPreviewSourceUrl(block, linkPreviewsById);
    return Boolean(
      parseNotionUrl(url) ||
      parseGoogleWorkspaceUrl(url) ||
      parseYouTubeUrl(url) ||
      parseInstagramPostUrl(url) ||
      parseThreadsPostUrl(url) ||
      parseXPostUrl(url),
    );
  }
  if (block.type !== 'embed') return false;
  switch (block.provider) {
    case 'notion':
      return Boolean(block.url && parseNotionUrl(block.url));
    case 'google-workspace':
      return Boolean(block.url && parseGoogleWorkspaceUrl(block.url));
    case 'youtube': {
      const url =
        block.url ||
        (block.videoId && buildYouTubeWatchUrl(block.videoId, block.startSeconds));
      return Boolean(url && parseYouTubeUrl(url));
    }
    case 'x':
    case 'threads':
    case 'instagram':
      return getSocialPostPreviewSource(block) !== null;
    default:
      return false;
  }
}
