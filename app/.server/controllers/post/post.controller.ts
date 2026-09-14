import { data, type LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  loadPostCommentsPage,
  requirePublishedCommentPost,
} from '~/.server/services/comments/post-comments-page.service';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { findPostDetails } from '~/.server/services/posts/post-details.service';
import { toPostDetailPage } from '~/lib/posts/post-detail';

export const postLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'postLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const postId = params.postId;
    if (!postId) throw new Response('포스트를 찾을 수 없습니다.', { status: 404 });
    const scope = await getHomePostsScope(getRequestContext(context));
    await requirePublishedCommentPost(postId, scope.viewerId ?? undefined);
    const result = await findPostDetails({
      postId,
      userId: scope.viewerId ?? undefined,
      authorSlug: params.handle,
      theme: scope.theme,
    });
    if (
      !result.post ||
      result.post.status !== 'PUBLISHED' ||
      result.post.deletedAt ||
      !result.post.publishedAt
    )
      throw new Response('포스트를 찾을 수 없습니다.', { status: 404 });
    const page = toPostDetailPage(serializeListValue(result), postId);
    const comments = createStreamedList({
      signal: request.signal,
      load: (signal) => loadPostCommentsPage(postId, scope.viewerId ?? undefined, signal),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'postLoader.comments',
        }),
    });
    return data({ scope, page, comments, postId }, { headers: PRIVATE_LIST_HEADERS });
  },
);
