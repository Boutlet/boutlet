import type { SearchResult } from '~/.server/db/prisma/search/search';
import type { HandledError } from '~/common/types/common.types';
import type { SafePost } from '~/common/types/data.types';
import type { DraftBundleLinkPreview } from '~/lib/api/posts/types/post.types';
import { safeFetch } from '~/lib/fetch';
import { formatQuery } from '~/lib/utils';
import type {
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

interface PostsListArgs {
  authorId?: string;
  channelId?: string;
  channelSlug?: string;
  bannedChannelSlugs?: string[];
  onlyArticleChannelSlugs?: string[];
  keyword?: string;
  relatedAssets?: string[];
  onlyBookmarked?: boolean;
  onlyPinned?: boolean;
  pinScope?: 'user' | 'channel';
  orderBy?: 'desc' | 'asc' | 'latest-bookmark';
  limit?: number;
  cursor?: string | null;
}

export async function postsList(args: PostsListArgs) {
  const query = formatQuery(args);
  const response = await safeFetch<
    SearchResult<SafePost> & {
      filesById: RenderFilesById;
      linkPreviewsById: Record<string, DraftBundleLinkPreview>;
      codeHtmlsByPostId: Record<string, RenderCodeHtmlsById>;
      paywallsByPostId: Record<string, RenderPaywallsByKey>;
      lockedPaywallsByPostId: Record<string, RenderLockedPaywallsByKey>;
    },
    HandledError
  >(`/api/posts?${query}`, {
    method: 'GET',
    credentials: 'include',
  });
  return response;
}
