import { data, type LoaderFunctionArgs, redirect } from 'react-router';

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
import {
  getHomePostsScope,
  loadHomePostsPage,
} from '~/.server/services/posts/home-posts.service';
import { findPostDetails } from '~/.server/services/posts/post-details.service';
import {
  getPostLocalization,
  resolvePostLocaleRoute,
} from '~/common/utils/post-localization';
import { toPostDetailPage } from '~/lib/posts/post-detail';
import {
  isParticipationSource,
  postParticipationsFilter,
} from '~/lib/posts/post-participations';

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
    });
    if (
      !result.post ||
      result.post.status !== 'PUBLISHED' ||
      result.post.deletedAt ||
      !result.post.publishedAt
    )
      throw new Response('포스트를 찾을 수 없습니다.', { status: 404 });
    const page = toPostDetailPage(serializeListValue(result), postId);
    const post = page.items[0];
    const policy = resolvePostLocaleRoute({
      postId,
      requestedLocale: params.lang,
      localization: getPostLocalization(post, {
        paywallsByKey: {
          ...page.resources.lockedPaywallsByPostId[postId],
          ...page.resources.paywallsByPostId[postId],
        },
        now: page.fetchedAt,
      }),
    });
    if (policy.notFound) throw new Response('Post language not found', { status: 404 });
    if (policy.redirect)
      throw redirect(`${policy.redirect.path}${new URL(request.url).search}`, {
        status: policy.redirect.status,
        headers: {
          'Cache-Control':
            policy.redirect.status === 302 ? 'private, no-store' : 'public, max-age=3600',
        },
      });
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
    // Recommend three direct Signal connections using current-version evaluation
    // quality and engagement; sidebar and the full connected list keep their sorts.
    // Stream alongside comments so a slow secondary query never holds up the post.
    const participations = isParticipationSource(post)
      ? createStreamedList({
          signal: request.signal,
          load: (signal) =>
            loadHomePostsPage({
              scope,
              filters: postParticipationsFilter(postId),
              signal,
            }),
          reportError: (error) =>
            reportControllerError(error, {
              request,
              context,
              kind: 'loader',
              operation: 'postLoader.participations',
            }),
        })
      : undefined;
    return data(
      {
        scope,
        page,
        comments,
        participations,
        postId,
        contentLanguage: policy.contentLocale,
      },
      { headers: { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie, Accept-Language' } },
    );
  },
);
