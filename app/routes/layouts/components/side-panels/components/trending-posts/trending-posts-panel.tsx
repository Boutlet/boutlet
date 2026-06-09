import { CgProfile } from 'react-icons/cg';
import { Link } from 'react-router';

import type { SafePost } from '~/common/types/data.types';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import { useRootInitDataStore } from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, getPostPath } from '~/lib/utils';

const SHOW_POSTS_LIMIT = 5;

export default function TrendingPostsPanel() {
  const { trendingPosts } = useRootInitDataStore();

  return (
    <section className="flex flex-col gap-1.5 rounded-xl bg-accent/60 px-2 py-4 dark:bg-accent/40">
      <h2 className="px-2 text-lg font-semibold text-foreground/90">Trending Posts</h2>

      <div className="flex w-full flex-col gap-px">
        {trendingPosts?.slice(0, SHOW_POSTS_LIMIT).map((post) => (
          <TrendingPostItem key={post.id} post={post} />
        ))}
      </div>
    </section>
  );
}

function TrendingPostItem({ post }: { post: SafePost }) {
  const [language] = useLanguage();

  return (
    <Link to={getPostPath(post)}>
      <button
        key={post.id}
        className="w-full cursor-pointer rounded-xl px-3 py-3 text-left"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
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
                  <CgProfile className="size-3.25 text-muted-foreground/50" />
                )
              }
              className="size-4.75 rounded-md"
            />
            <DisplayNameWithIcon
              displayName={post.author.displayName}
              kind={post.author.kind}
              containerClassName="shrink-0"
              className="text-[13px] font-medium tracking-tight text-foreground/80"
              iconClassName="size-2"
            />
          </div>

          <time className="text-[13px] text-muted-foreground/90">
            {getTimeAgo(post.publishedAt, language)}
          </time>
        </div>

        <div className="mt-1.25 space-y-0.75">
          {post.title ? (
            <h5 className="line-clamp-2 text-[15px] font-medium text-foreground/90">
              {post.i18n?.title?.[language] ?? post.title}
            </h5>
          ) : (
            <p
              className={cn('line-clamp-3 text-sm text-foreground/70', {
                'line-clamp-2': post.title,
              })}
            >
              {post.thumbnailFile?.renderCache?.generatedAt ?? post.previewText}
            </p>
          )}
        </div>
      </button>
    </Link>
  );
}
