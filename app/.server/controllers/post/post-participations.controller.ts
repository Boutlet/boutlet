import type { LoaderFunctionArgs } from 'react-router';

import {
  createStreamedList,
  LIST_QUERY_TIMEOUT_MS,
} from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import {
  PRIVATE_LIST_HEADERS,
  serializeListValue,
} from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { searchRecommendedPostParticipations } from '~/.server/services/posts/recommended-participations.service';
import {
  HOME_POSTS_SCOPE_HEADER,
  type HomePostsScope,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

const headers = { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie, Accept-Language' };

function isScope(value: unknown): value is HomePostsScope {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const scope = value as Partial<HomePostsScope>;
  return (
    (scope.viewerId === null || typeof scope.viewerId === 'string') &&
    typeof scope.language === 'string' &&
    scope.language.length > 0
  );
}

export const postParticipationsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'postParticipationsLoader' },
  async (args: LoaderFunctionArgs) => {
    const params = new URL(args.request.url).searchParams;
    const rawPostId = params.get('postId');
    const postId = rawPostId?.trim();
    if (
      !rawPostId ||
      !postId ||
      rawPostId.length > 32 ||
      params.getAll('postId').length !== 1 ||
      [...params.keys()].some((key) => key !== 'postId')
    ) {
      return Response.json(
        { error: 'Invalid participation preview request' },
        { status: 400, headers },
      );
    }
    args.request.signal.throwIfAborted();
    const scope = await getHomePostsScope(getRequestContext(args.context));
    const requestedScope = args.request.headers.get(HOME_POSTS_SCOPE_HEADER);
    if (requestedScope !== null) {
      let expected: unknown;
      try {
        expected = JSON.parse(requestedScope);
      } catch {
        return Response.json(
          { error: 'Invalid participation preview scope' },
          { status: 400, headers },
        );
      }
      if (!isScope(expected)) {
        return Response.json(
          { error: 'Invalid participation preview scope' },
          { status: 400, headers },
        );
      }
      if (!isSameHomePostsScope(expected, scope)) {
        return Response.json({ code: 'LIST_SCOPE_CHANGED' }, { status: 409, headers });
      }
    }
    try {
      const result = await createStreamedList({
        signal: args.request.signal,
        timeoutMs: LIST_QUERY_TIMEOUT_MS,
        load: (signal) =>
          searchRecommendedPostParticipations({
            postId,
            userId: scope.viewerId ?? undefined,
            signal,
          }),
        reportError: (error) =>
          reportControllerError(error, {
            ...args,
            kind: 'loader',
            operation: 'postParticipationsLoader.page',
          }),
      });
      args.request.signal.throwIfAborted();
      return Response.json(
        serializeListValue({
          ...result,
          meta: { scope, fetchedAt: Date.now() },
        }),
        { headers },
      );
    } catch (error) {
      if (args.request.signal.aborted) throw error;
      const status =
        (error instanceof Response || error instanceof Error) && 'status' in error
          ? error.status
          : undefined;
      if (status === 403 || status === 404) {
        return Response.json(
          { code: 'POST_PARTICIPATIONS_UNAVAILABLE' },
          { status, headers },
        );
      }
      if (status === 504) {
        return Response.json({ code: 'LIST_QUERY_TIMEOUT' }, { status, headers });
      }
      throw error;
    }
  },
);
