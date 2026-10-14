import type { PostListFilters } from './post-list';

export type ConnectedPostType = 'all' | 'mission' | 'signal' | 'quote';
export type PostConnectionsSort = 'latest' | 'oldest';

export function connectedPostsPath(postId: string) {
  return `/posts/${encodeURIComponent(postId)}/connections`;
}

export function getPostConnectionsParams(params: URLSearchParams): {
  type: ConnectedPostType;
  sort: PostConnectionsSort;
} {
  const type = params.get('type');
  return {
    type: type === 'mission' || type === 'signal' || type === 'quote' ? type : 'all',
    sort: params.get('sort') === 'oldest' ? 'oldest' : 'latest',
  };
}

export function postConnectionsFilter(
  postId: string,
  type: ConnectedPostType = 'all',
  sort: PostConnectionsSort = 'latest',
): PostListFilters {
  return {
    connectedToPostId: postId,
    connectedPostType: type,
    orderBy: sort === 'oldest' ? 'asc' : 'desc',
    excludeBlockedUsers: true,
    limit: 20,
  };
}

export class PostConnectionsUnavailableError extends Error {
  constructor() {
    super('Connected post source is unavailable');
    this.name = 'PostConnectionsUnavailableError';
  }
}
