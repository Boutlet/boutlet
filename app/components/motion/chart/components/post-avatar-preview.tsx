/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */

/* eslint-disable jsx-a11y/click-events-have-key-events */
import { flushSync } from 'react-dom';
import { CgProfile } from 'react-icons/cg';

import type { Language } from '~/common/config';
import type { SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import { useFeedStore } from '~/stores/use-feed-store';

import type { PostCluster } from '../chart';

interface Props {
  cluster: PostCluster;
  close: () => void;
  className?: string;
}

export default function PostAvatarPreview({ cluster, close, className }: Props) {
  const [language] = useLanguage();
  const store = useFeedStore();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();

  const handleClick = (post: SafePost) => {
    flushSync(() => {
      if (store.scrollRef.current) {
        store.setListScroll(store.feedTab, store.scrollRef.current.scrollTop);
      }
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('post', post.id);
        return params;
      });
    });
    close();
  };

  return (
    <div className={cn(className)}>
      <div className="scroll-stable max-h-[45dvh] overflow-y-auto t:max-h-[35dvh]">
        {cluster.posts.map((post, i) => (
          <PostItem
            key={i}
            item={post}
            language={language}
            onClick={handleClick}
            className="mb-4 last:mb-0"
          />
        ))}
      </div>
    </div>
  );
}

interface FeedPostItemProps {
  item: SafePost;
  language: Language;
  onClick: (post: SafePost) => void;
  className?: string;
}

const PostItem = ({ item, language, onClick, className }: FeedPostItemProps) => {
  const { filesById, codeHtmlsById, paywallsByKey, lockedPaywallsByKey } = useFeedStore();

  const avatarRenderCache = item.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <article
      className={cn(
        'flex h-full w-full cursor-pointer flex-col items-start rounded-xl bg-background shadow-xs hover:bg-background/50 dark:bg-background/85 dark:shadow-none dark:hover:bg-background/50',
        'gap-2 px-3 py-3.5 t:px-3.5 t:py-4',
        className,
      )}
      onClick={() => onClick(item)}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Avatar
            src={
              avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url
            }
            fallback={
              avatarRenderCache?.original?.blurhash ? (
                <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
              ) : (
                <CgProfile className="text-muted-foreground/90" />
              )
            }
            className="size-10 rounded-xl t:size-9"
          />
          <h4 className="text-sm font-semibold">{item.author.displayName}</h4>
          <time className="text-xs text-muted-foreground">
            {getTimeAgo(item.publishedAt, language)}
          </time>
        </div>
        <time className="text-xs text-muted-foreground">
          {new Date(item.publishedAt).toLocaleString(language)}
        </time>
      </div>
      <div
        className={cn(
          'flex shrink grow flex-col justify-center overflow-hidden pl-1',
          'h-auto gap-1',
        )}
      >
        <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
          <div
            className={cn(
              'flex w-full shrink grow flex-col justify-center overflow-hidden',
              'h-auto gap-2',
            )}
          >
            <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
              <PostDocumentRenderer
                key={item.id}
                document={item.document.structure}
                filesById={filesById}
                codeHtmlsById={codeHtmlsById}
                paywallsByKey={paywallsByKey}
                lockedPaywallsByKey={lockedPaywallsByKey}
                imageMaxHeight={520}
                // onImageFullscreen={onImageClick}
                // onRefreshFile={onRefreshFile}
                clampEnabled
                clampTextLines={5}
                clampBlockLineWeights={{
                  image: 3,
                  paywall: 3,
                  video: 4,
                  embed: 3,
                }}
                clampTableMaxHeight={200}
                clampCodeMaxHeight={240}
                paidPreviewClassName="hidden"
              />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
