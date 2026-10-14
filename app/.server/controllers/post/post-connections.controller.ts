import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { NotFoundException } from '~/.server/lib/exceptions';
import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import {
  getHomePostsScope,
  loadHomePostsPage,
} from '~/.server/services/posts/home-posts.service';
import { findPostDetails } from '~/.server/services/posts/post-details.service';
import {
  getPostConnectionsParams,
  postConnectionsFilter,
} from '~/lib/posts/post-connections';
import { toPostDetailPage } from '~/lib/posts/post-detail';

export const postConnectionsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'postConnectionsLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const postId = params.postId;
    if (!postId) throw new Response('Post not found', { status: 404 });
    const scope = await getHomePostsScope(getRequestContext(context));
    const { type, sort } = getPostConnectionsParams(new URL(request.url).searchParams);
    const filters = postConnectionsFilter(postId, type, sort);
    request.signal.throwIfAborted();
    try {
      // The list service validates the source with the same access rules as its
      // connected count on every request, including later REST pages.
      const posts = await loadHomePostsPage({ scope, filters, signal: request.signal });
      const result = await findPostDetails({
        postId,
        userId: scope.viewerId ?? undefined,
      });
      request.signal.throwIfAborted();
      const post = result.post;
      if (!post || post.status !== 'PUBLISHED' || post.deletedAt || !post.publishedAt)
        throw new Response('Post not found', { status: 404 });
      const sourcePage = toPostDetailPage(serializeListValue(result), postId);
      const source = sourcePage.items[0];
      if (!['BOUT', 'MISSION'].includes(source.boutContext?.role ?? ''))
        throw new Response('Post not found', { status: 404 });
      if (source.boutContext.role === 'MISSION' && type === 'mission') {
        const url = new URL(request.url);
        url.searchParams.delete('type');
        throw redirect(`${url.pathname}${url.search}`, { headers: PRIVATE_LIST_HEADERS });
      }
      return data(
        { scope, source, sourcePage, posts, filters, type, sort },
        { headers: { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie, Accept-Language' } },
      );
    } catch (error) {
      if (error instanceof NotFoundException)
        throw new Response('Post not found', { status: 404 });
      throw error;
    }
  },
);
