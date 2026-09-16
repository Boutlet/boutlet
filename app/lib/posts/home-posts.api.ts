import { postsList } from '~/lib/api/posts/posts-list.api';
import { type FetchJsonResult, safeFetch } from '~/lib/fetch';

import { isRecord, toHomePostsPage } from './home-posts.dto';
import {
  HOME_POSTS_QUERY,
  HOME_POSTS_SCOPE_HEADER,
  type HomePostsFilesResponse,
  type HomePostsMeta,
  type HomePostsPage,
  type HomePostsScope,
  isSameHomePostsScope,
} from './home-posts.types';
import type { PostListFilters } from './post-list';

export class ListScopeChangedError extends Error {
  constructor() {
    super('목록의 사용자 또는 설정이 변경되었습니다.');
    this.name = 'ListScopeChangedError';
  }
}

function requestOptions(scope: HomePostsScope, signal: AbortSignal): RequestInit {
  return {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    credentials: 'include',
    cache: 'no-store',
    headers: { [HOME_POSTS_SCOPE_HEADER]: JSON.stringify(scope) },
  };
}

function readResponse(response: FetchJsonResult<unknown>, scope: HomePostsScope) {
  if (response.ok === false) {
    if (
      response.status === 409 &&
      isRecord(response.data) &&
      response.data.code === 'LIST_SCOPE_CHANGED'
    ) {
      throw new ListScopeChangedError();
    }
    if (response.cause) throw response.cause;
    throw new Error(`목록 요청을 완료하지 못했습니다. (${response.status ?? 'network'})`);
  }
  const result = response.data;
  if (!isRecord(result) || !isRecord(result.meta) || !isRecord(result.meta.scope)) {
    throw new TypeError('포스트 목록 응답 메타데이터가 올바르지 않습니다.');
  }
  const { meta } = result;
  const actual = meta.scope as Record<string, unknown>;
  if (
    !(actual.viewerId === null || typeof actual.viewerId === 'string') ||
    typeof actual.language !== 'string' ||
    typeof meta.fetchedAt !== 'number' ||
    !Number.isFinite(meta.fetchedAt) ||
    meta.fetchedAt < 0
  )
    throw new TypeError('포스트 목록 응답 메타데이터가 올바르지 않습니다.');
  if (!isSameHomePostsScope(actual as HomePostsScope, scope))
    throw new ListScopeChangedError();
  return {
    result,
    meta: {
      scope: { viewerId: actual.viewerId, language: actual.language },
      fetchedAt: meta.fetchedAt,
    } as HomePostsMeta,
  };
}

export async function fetchPostListPage(
  scope: HomePostsScope,
  cursor: string | null,
  signal: AbortSignal,
  filters: PostListFilters = HOME_POSTS_QUERY,
): Promise<HomePostsPage> {
  signal.throwIfAborted();
  const response = await postsList(
    { ...filters, ...(cursor && { cursor }) },
    requestOptions(scope, signal),
  );
  signal.throwIfAborted();
  const { result, meta } = readResponse(response, scope);
  return toHomePostsPage(result, meta.fetchedAt);
}

export async function refreshHomePostFiles(
  scope: HomePostsScope,
  postId: string,
  signal: AbortSignal,
): Promise<HomePostsFilesResponse> {
  signal.throwIfAborted();
  const options = requestOptions(scope, signal);
  const response = await safeFetch('/api/posts/files/refresh', {
    ...options,
    method: 'POST',
    headers: { ...options.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ postIds: [postId] }),
  });
  signal.throwIfAborted();
  const { result, meta } = readResponse(response, scope);
  if (!isRecord(result.filesById))
    throw new TypeError('파일 응답 형식이 올바르지 않습니다.');
  return {
    scope: meta.scope,
    filesById: result.filesById as HomePostsFilesResponse['filesById'],
  };
}

export const fetchHomePostsPage = fetchPostListPage;
