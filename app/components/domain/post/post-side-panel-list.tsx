import { useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { HomePostsResources, HomePostsScope } from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';

import { PostSidePanelItem } from './post-side-panel-item';

export function PostSidePanelList({
  title,
  posts,
  scope,
  resources,
}: {
  title: string;
  posts: SafePost[];
  scope: HomePostsScope;
  resources: HomePostsResources;
}) {
  const headingId = useId();
  const client = useQueryClient();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-1 text-sm font-semibold">
        {title}
      </h2>
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <PostSidePanelItem
              post={post}
              resources={resources}
              language={scope.language}
              refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
