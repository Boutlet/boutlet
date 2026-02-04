/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */

/* eslint-disable jsx-a11y/click-events-have-key-events */
import { flushSync } from 'react-dom';

import type { Language } from '~/common/config';
import type { ClientSocial } from '~/common/types/client-data.types';
import BlockView from '~/components/block-view/block-view';
import { Avatar } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import { getTimeAgo } from '~/lib/date';
import type { SocialBlock } from '~/lib/social-note/types/social-block';
import { bts, cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import type { SocialCluster } from '../chart';

interface Props {
  cluster: SocialCluster;
  close: () => void;
  className?: string;
}

export default function PostAvatarPreview({ cluster, close, className }: Props) {
  const [language] = useLanguage();
  const store = useFeedStore();
  const [_, setQueries] = useQueries<{
    feed?: string;
  }>();

  const handleClick = (post: ClientSocial) => {
    flushSync(() => {
      if (store.scrollRef.current) {
        store.setListScroll(store.feedTab, store.scrollRef.current.scrollTop);
      }
      setQueries(() => {
        const params = new URLSearchParams(window.location.search);
        params.set('feed', bts(post._id));
        return params;
      });
    });
    close();
  };

  return (
    <div className={cn(className)}>
      <div className="scroll-stable max-h-[45dvh] overflow-y-auto t:max-h-[35dvh]">
        {cluster.socials.map((post, i) => (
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
  item: ClientSocial;
  language: Language;
  onClick: (social: ClientSocial) => void;
  className?: string;
}

const PostItem = ({ item, language, onClick, className }: FeedPostItemProps) => {
  const { blocks } = item.structure;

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
            size="xs"
            src={item.author.currentAvatar?.largeUrl}
            fallback={item.author.name.substring(0, 2)}
          />
          <h4 className="text-sm font-semibold">{item.author.name}</h4>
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
          <p
            className={cn(
              'line-clamp-5 flex-1 space-y-2 truncate pt-0.5 text-base font-normal whitespace-normal text-foreground/80',
            )}
          >
            {blocks.map((b, idx) => (
              <div key={idx} className="text-sm text-foreground/80 select-none">
                <BlockView key={idx} block={b as SocialBlock} onFullscreen={() => null} />
              </div>
            ))}
          </p>
        </div>
      </div>
    </article>
  );
};
