import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router';

import {
  createStreamedList,
  ListQueryTimeoutError,
} from '~/.server/lib/create-streamed-list';
import {
  HttpException,
  InvalidException,
  MethodNotAllowedException,
} from '~/.server/lib/exceptions';
import { getRequestContext } from '~/.server/lib/request-context';
import { reportControllerError } from '~/.server/services/logs/error-log.service';
import {
  assertHomePostsScope,
  PRIVATE_LIST_HEADERS,
  readHomePostsCursor,
  readRefreshPostIds,
} from '~/.server/services/posts/home-posts.dto';
import {
  getHomePostsScope,
  loadHomePostsPage,
  refreshHomePostsFiles,
} from '~/.server/services/posts/home-posts.service';

async function postsError(
  error: unknown,
  args: LoaderFunctionArgs | ActionFunctionArgs,
  kind: 'loader' | 'action',
  operation: string,
) {
  if (error instanceof Response) return error;
  if (args.request.signal.aborted) throw error;
  void reportControllerError(error, { ...args, kind, operation });
  const status =
    error instanceof HttpException || error instanceof ListQueryTimeoutError
      ? error.status
      : 500;
  return Response.json(
    {
      error: {
        message:
          status < 500 && error instanceof Error
            ? error.message
            : '목록 요청을 처리하지 못했습니다. 다시 시도해 주세요.',
      },
    },
    { status, headers: PRIVATE_LIST_HEADERS },
  );
}

export async function homePostsLoader(args: LoaderFunctionArgs) {
  const { request, context } = args;
  try {
    if (!['GET', 'HEAD'].includes(request.method)) throw new MethodNotAllowedException();
    const cursor = readHomePostsCursor(request.url);
    const scope = await getHomePostsScope(getRequestContext(context));
    assertHomePostsScope(request, scope);
    const page = await createStreamedList({
      signal: request.signal,
      load: (signal) => loadHomePostsPage({ scope, cursor, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'homePostsLoader',
        }),
    });
    return Response.json({ scope, page }, { headers: PRIVATE_LIST_HEADERS });
  } catch (error) {
    return postsError(error, args, 'loader', 'homePostsLoader');
  }
}

export async function homePostsFilesAction(args: ActionFunctionArgs) {
  const { request, context } = args;
  try {
    if (request.method !== 'POST') throw new MethodNotAllowedException();
    const scope = await getHomePostsScope(getRequestContext(context));
    assertHomePostsScope(request, scope);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new InvalidException('Invalid JSON body');
    }
    const postIds = readRefreshPostIds(body);
    const filesById = await createStreamedList({
      signal: request.signal,
      load: (signal) => refreshHomePostsFiles({ scope, postIds, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'action',
          operation: 'homePostsFilesAction',
        }),
    });
    return Response.json({ scope, filesById }, { headers: PRIVATE_LIST_HEADERS });
  } catch (error) {
    return postsError(error, args, 'action', 'homePostsFilesAction');
  }
}
