import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import { ChannelIcon } from '~/components/icons';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { useUiTranslation } from '~/lib/i18n';
import type { InfiniteListData } from '~/lib/lists/types';
import { formatCount } from '~/lib/numbers/format-count';
import type {
  HomePostsPage,
  HomePostsResources,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';
import { refreshCachedPostFiles } from '~/lib/posts/home-posts-cache';
import { getPostAuthorPresentation } from '~/lib/posts/post-bout-presentation';
import type { SidePanelChannel, SidePanelTopic } from '~/lib/side-panel/side-panel.types';
import { userProfilePath } from '~/lib/users/user-profile.types';

import { PostSidePanelItem } from './post-side-panel-item';

/** Author rows observe the shared post cache, including blocking and deletion updates. */
export function SidePanelAuthorsSection({
  title,
  scope,
  page,
  observeCache = false,
}: {
  title: string;
  scope: HomePostsScope;
  page: HomePostsPage | null;
  /** Explore's streamed loader page needs observation; side-panel queries already provide it. */
  observeCache?: boolean;
}) {
  if (!page?.items.length) return null;
  return observeCache ? (
    <ObservedAuthors title={title} scope={scope} page={page} />
  ) : (
    <Authors title={title} scope={scope} page={page} />
  );
}

function ObservedAuthors({
  title,
  scope,
  page,
}: {
  title: string;
  scope: HomePostsScope;
  page: HomePostsPage;
}) {
  const { data } = useQuery<InfiniteListData<SafePost, HomePostsResources>>({
    queryKey: [
      'lists',
      'posts',
      scope,
      {
        source: 'side-panel-authors',
        excludeBlockedUsers: true,
        fetchedAt: page.fetchedAt,
        postIds: page.items.map((post) => post.id),
      },
    ],
    queryFn: skipToken,
    initialData: { pages: [page], pageParams: [null] },
    staleTime: Infinity,
    gcTime: 120_000,
  });
  const current = data?.pages[0];
  return current ? <Authors title={title} scope={scope} page={current} /> : null;
}

function Authors({
  title,
  scope,
  page,
}: {
  title: string;
  scope: HomePostsScope;
  page: HomePostsPage;
}) {
  const ui = useUiTranslation();
  const headingId = useId();
  const client = useQueryClient();
  const seen = new Set<string>();
  const posts = page.items
    .filter((post) => {
      const author = post.author;
      if (
        getPostAuthorPresentation(post) !== 'PROFILE' ||
        !author?.handle ||
        seen.has(author.id)
      )
        return false;
      seen.add(author.id);
      return true;
    })
    .slice(0, 3);
  if (!posts.length) return null;

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-sm font-semibold">
        {title}
      </h2>
      <ul className="mt-3 divide-y divide-border-subtle">
        {posts.map((post) => {
          const author = post.author!;
          const avatar = author.currentAvatar?.renderCache;
          const name = author.displayName?.trim() || author.handle;
          return (
            <li key={author.id} className="py-4 first:pt-0 last:pb-0">
              <Link
                to={userProfilePath(author.handle)}
                className="flex w-fit max-w-full items-center gap-2.5 rounded-lg text-sm font-medium transition-colors outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar
                  size="sm"
                  className="size-8 shrink-0"
                  alt=""
                  aria-hidden="true"
                  src={avatar?.derivatives?.md?.url ?? avatar?.original?.url ?? undefined}
                  fallback={
                    avatar?.original?.blurhash ? (
                      <AvatarBlurhash hash={avatar.original.blurhash} />
                    ) : (
                      name.slice(0, 1)
                    )
                  }
                />
                <span className="min-w-0">
                  <span className="block truncate">{name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    @{author.handle}
                  </span>
                </span>
              </Link>
              <PostSidePanelItem
                post={post}
                resources={page.resources}
                language={scope.language}
                metadataLabel={ui('explore.latestPost_0aab5')}
                refreshFiles={() => refreshCachedPostFiles(client, scope, post.id)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SidePanelTopicsSection({
  title,
  topics,
}: {
  title: string;
  topics: SidePanelTopic[];
}) {
  const headingId = useId();
  if (!topics.length) return null;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-sm font-semibold">
        {title}
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {topics.slice(0, 6).map((topic) => (
          <li key={`${topic.kind}:${topic.value}`} className="max-w-full min-w-0">
            <Link
              to={`/explore?${new URLSearchParams({ q: topic.value })}`}
              className="inline-flex max-w-full items-center rounded-full border border-border-subtle px-3 py-1.5 text-xs text-muted-foreground transition-colors outline-none hover:border-brand-border hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate">
                {topic.kind === 'tag' ? '#' : ''}
                {topic.value}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SidePanelChannelsSection({
  title,
  channels,
  language,
}: {
  title: string;
  channels: SidePanelChannel[];
  language: string;
}) {
  const ui = useUiTranslation();
  const headingId = useId();
  if (!channels.length) return null;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-sm font-semibold">
        {title}
      </h2>
      <ul className="mt-2 divide-y divide-border-subtle">
        {channels.slice(0, 2).map((channel) => (
          <li key={channel.id}>
            <Link
              to={`/channels/${encodeURIComponent(channel.slug)}`}
              className="flex min-w-0 items-start gap-2.5 rounded-lg py-3 outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Avatar
                size="sm"
                className="size-9 shrink-0 rounded-lg"
                alt=""
                aria-hidden="true"
                src={channel.avatarUrl ?? undefined}
                fallback={<ChannelIcon className="size-4" aria-hidden="true" />}
              />
              <span className="min-w-0 space-y-1">
                <span className="block truncate text-sm font-medium">{channel.name}</span>
                {channel.description && (
                  <span className="line-clamp-2 block text-xs leading-5 text-muted-foreground">
                    {channel.description}
                  </span>
                )}
                {channel.memberCount > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    {ui('channels.memberCount', {
                      count: formatCount(channel.memberCount, language),
                    })}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
