import { useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import { ChevronDownIcon } from './chevron-icon';

const SHOW_POSTS_LIMIT = 5;

interface Props {
  posts: SafePost[];
  isMore: boolean;
  onClose: () => void;
}

export default function MobilePostsResult({ posts, isMore, onClose }: Props) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const { setPost } = useFeedStore();
  const { tab, handleTabChange } = useSideBarStore();
  const handleClick = (post: SafePost) => {
    setPost(post);
    if (tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, true);
    }
    onClose();
  };

  const [open, setOpen] = useState(false);
  const showChevron = posts.length > SHOW_POSTS_LIMIT;

  return (
    <div>
      <button
        className="flex items-center justify-between gap-1.5 px-3 py-0.5 text-left"
        onClick={() => setOpen(!open)}
      >
        <h4 className="text-sm text-muted-foreground/90">
          <span>{t.header.globalSearch.postsResults}</span>
          <span className="relative bottom-px ml-1 text-[13px]">
            (<span>{posts.length}</span>
            {isMore ? <span className="ml-px">+</span> : ''})
          </span>
        </h4>
        {showChevron && (
          <ChevronDownIcon isOpen={open} className="size-3.75 text-muted-foreground/80" />
        )}
      </button>
      <div className="flex flex-col gap-0.5">
        {posts.slice(0, open ? undefined : SHOW_POSTS_LIMIT).map((post) => (
          <button
            key={post.id}
            className="cursor-pointer rounded-xl px-3 py-4 text-left transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/40"
            onClick={() => handleClick(post)}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Avatar
                  src={
                    post.author.currentAvatar?.renderCache?.derivatives?.sm?.url ||
                    post.author.currentAvatar?.renderCache?.original?.url
                  }
                  fallback={
                    post.author.currentAvatar?.renderCache?.original?.blurhash ? (
                      <AvatarBlurhash
                        hash={post.author.currentAvatar.renderCache.original.blurhash}
                      />
                    ) : (
                      <DefaultProfileAvatar
                        handle={post.author.handle}
                        className="text-muted-foreground/90"
                      />
                    )
                  }
                  className="size-5 rounded-md"
                />
                <DisplayNameWithIcon
                  displayName={post.author.displayName}
                  kind={post.author.kind}
                  containerClassName="shrink-0"
                  className="text-sm font-medium tracking-tight text-foreground/80"
                  iconClassName="size-2.25"
                />
              </div>

              <time className="text-sm text-muted-foreground/90">
                {getTimeAgo(post.publishedAt, language)}
              </time>
            </div>

            <div className="mt-1.25 space-y-0.75">
              {post.title && (
                <h5 className="line-clamp-2 text-base font-medium">
                  {post.i18n?.title?.[language] ?? post.title}
                </h5>
              )}
              <p
                className={cn('line-clamp-3 text-sm text-muted-foreground', {
                  'line-clamp-2': post.title,
                })}
              >
                {post.previewText}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
