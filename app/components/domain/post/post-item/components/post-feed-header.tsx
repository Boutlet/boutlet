import type { ReactNode } from 'react';

import type { SafePost } from '~/common/types/data.types';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';

import { PostBoutBadges } from './post-bout-badges';
import { PostItemHeader } from './post-item-header';

/** Role cards and details share a badge/menu row and show dates only with a speaker. */
export function PostFeedHeader({
  post,
  language,
  snapshotAt,
  actions,
  roleAccessory,
}: {
  post: Pick<SafePost, 'author' | 'channel' | 'publishedAt' | 'boutContext'>;
  language: string;
  snapshotAt: number;
  actions?: ReactNode;
  roleAccessory?: ReactNode;
}) {
  if (!post.boutContext)
    return <PostItemHeader post={post} language={language} actions={actions} />;
  const showAuthor = getPostAuthorPresentation(post) === 'PROFILE';
  return (
    <div
      data-slot="post-feed-header"
      data-author-presentation={showAuthor ? 'PROFILE' : 'NONE'}
      className="space-y-3"
    >
      <PostBoutBadges
        context={post.boutContext}
        snapshotAt={snapshotAt}
        actions={actions}
        roleAccessory={roleAccessory}
      />
      {showAuthor ? (
        <PostItemHeader post={post} language={language} />
      ) : post.channel ? (
        <p className="truncate text-xs text-muted-foreground">
          {getLocalizedChannelName(post.channel, language)}
        </p>
      ) : null}
    </div>
  );
}
