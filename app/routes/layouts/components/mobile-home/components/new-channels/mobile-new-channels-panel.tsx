import { startTransition } from 'react';

import type { ChannelData } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

const SHOW_POSTS_LIMIT = 5;

export default function MobileNewChannelsPanel() {
  const { t, rootInit } = useRootLoaderData();
  // const { recentChannels } = useRootInitDataStore();
  const items = rootInit?.[2]?.items;

  return (
    <section
      aria-label="New channels"
      className="flex w-full flex-col gap-1.5 rounded-xl bg-background px-2 py-5 dark:bg-accent/20"
    >
      <h2 className="px-2 text-lg font-semibold text-foreground/90">
        {t.sidePanel.newChannels}
      </h2>

      <div className="mt-0.5 flex w-full flex-col gap-1">
        {items?.slice(0, SHOW_POSTS_LIMIT).map((channel) => (
          <NewChannelItem key={channel.id} channel={channel} />
        ))}
      </div>
    </section>
  );
}

function NewChannelItem({ channel }: { channel: ChannelData }) {
  const [language] = useLanguage();
  const { tab, handleTabChange } = useSideBarStore();
  const { feedChannels, addFeedChannel, feedTab, setFeedTab, setPost } = useFeedStore();
  const [, setQueries] = useQueries<{ post?: string }>();

  const dismissPostDetail = () => {
    setQueries((params) => {
      params.delete('post');
      params.delete('news');
      return params;
    });
    setPost(null);
  };

  const handleClick = () => {
    if (!feedChannels.some((c) => c.slug === channel.slug)) {
      addFeedChannel(channel as any);
    }
    if (feedTab !== channel.slug) {
      setFeedTab(channel.slug, false);
    }
    startTransition(() => {
      if (tab !== SideBarTab.FEED) {
        requestAnimationFrame(() => {
          handleTabChange(SideBarTab.FEED, true);
          queueMicrotask(() => dismissPostDetail());
        });
      } else {
        dismissPostDetail();
      }
    });
  };

  return (
    <button
      key={channel.id}
      className="w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors duration-75 hover:bg-accent/60 n:px-3.5 dark:hover:bg-accent/50"
      onClick={handleClick}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            src={
              channel.currentAvatar?.renderCache?.derivatives?.sm?.url ||
              channel.currentAvatar?.renderCache?.original?.url
            }
            fallback={
              channel.currentAvatar?.renderCache?.original?.blurhash ? (
                <AvatarBlurhash
                  hash={channel.currentAvatar.renderCache.original.blurhash}
                />
              ) : (
                channel.name.substring(0, 2)
              )
            }
            className="size-11 rounded-xl text-sm text-muted-foreground/80"
          />
          <div className="min-w-0 space-y-1.5">
            <p className="truncate text-[15px] font-medium text-foreground/90">
              {channel.i18n?.name?.[language] || channel.name}
            </p>
            <p className="truncate text-[13px] leading-none text-muted-foreground/80">
              {channel.i18n?.description?.[language] || channel.description}
              {channel.i18n?.description?.[language] || channel.description}
              {channel.i18n?.description?.[language] || channel.description}
              {channel.i18n?.description?.[language] || channel.description}
            </p>
          </div>
        </div>
      </div>
    </button>
  );
}
