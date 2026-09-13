import { hashKey } from '@tanstack/react-query';

import type {
  HomePostsFilesResponse,
  HomePostsPage,
  HomePostsResponse,
  HomePostsScope,
} from './home-posts.types';

export class ListScopeChangedError extends Error {
  constructor() {
    super('목록의 사용자 또는 설정이 변경되었습니다.');
    this.name = 'ListScopeChangedError';
  }
}

async function request<T extends { scope: HomePostsScope }>(
  url: string,
  scope: HomePostsScope,
  options: RequestInit,
): Promise<T> {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch(url, {
    ...options,
    signal: options.signal ? AbortSignal.any([options.signal, timeout]) : timeout,
    credentials: 'include',
    cache: 'no-store',
    headers: { ...options.headers, 'X-Boutlet-List-Scope': JSON.stringify(scope) },
  });
  if (response.status === 409) throw new ListScopeChangedError();
  if (!response.ok)
    throw new Error(`목록 요청을 완료하지 못했습니다. (${response.status})`);
  const result = (await response.json()) as T;
  if (hashKey([result.scope]) !== hashKey([scope])) throw new ListScopeChangedError();
  return result;
}

export async function fetchHomePostsPage(
  scope: HomePostsScope,
  cursor: string | null,
  signal: AbortSignal,
): Promise<HomePostsPage> {
  const search = new URLSearchParams();
  if (cursor) search.set('cursor', cursor);
  const { page } = await request<HomePostsResponse>(`/api/home/posts?${search}`, scope, {
    signal,
  });
  if (
    !page ||
    !Array.isArray(page.items) ||
    !page.resources ||
    !Number.isFinite(page.fetchedAt)
  ) {
    throw new Error('포스트 목록 응답 형식이 올바르지 않습니다.');
  }
  return page;
}

export async function refreshHomePostFiles(
  scope: HomePostsScope,
  postId: string,
  signal: AbortSignal,
) {
  return request<HomePostsFilesResponse>('/api/home/posts/files', scope, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postIds: [postId] }),
  });
}
