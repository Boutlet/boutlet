import type { SafePost } from '~/common/types/data.types';
import type { PostsListResult, SignedFile } from '~/lib/api/posts/types/post.types';
import type { ListPage } from '~/lib/lists/types';

export const HOME_POSTS_PAGE_SIZE = 20;
export const HOME_POSTS_SCOPE_HEADER = 'X-Boutlet-List-Scope';

export type HomePostsScope = {
  viewerId: string | null;
  language: string;
  theme: 'light' | 'dark';
};

export type HomePostsResources = Omit<PostsListResult, 'items' | 'cursor'>;
export type HomePostsPage = ListPage<SafePost, HomePostsResources>;
export type HomePostsResponse = { scope: HomePostsScope; page: HomePostsPage };
export type HomePostsFilesResponse = {
  scope: HomePostsScope;
  filesById: Record<string, SignedFile>;
};

export const homePostsKey = (scope: HomePostsScope) =>
  ['lists', 'posts', scope, { orderBy: 'desc', limit: HOME_POSTS_PAGE_SIZE }] as const;

export function isSameHomePostsScope(a: HomePostsScope, b: HomePostsScope) {
  return a.viewerId === b.viewerId && a.language === b.language && a.theme === b.theme;
}
