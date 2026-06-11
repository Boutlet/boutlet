import { Link } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';

const SHOW_POSTS_LIMIT = 2;

export default function NewChannelsPanel() {
  const { t, rootInit } = useRootLoaderData();
  // const { recentChannels } = useRootInitDataStore();
  const items = rootInit?.[2]?.items;

  return (
    <section
      aria-label="New channels"
      className="flex w-full flex-col gap-1.5 rounded-xl bg-background px-2 py-4 dark:bg-accent/20"
    >
      <h2 className="px-2 text-lg font-semibold text-foreground/90">
        {t.sidePanel.newChannels}
      </h2>

      <div className="flex w-full flex-col">
        {items?.slice(0, SHOW_POSTS_LIMIT).map((channel) => (
          <NewChannelItem key={channel.id} channel={channel} />
        ))}
      </div>
    </section>
  );
}

function NewChannelItem({ channel }: { channel: ChannelData }) {
  const [language] = useLanguage();

  return (
    <Link to={`/channels/${channel.slug}`}>
      <button
        key={channel.id}
        className="w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors duration-75 hover:bg-accent/60 dark:hover:bg-accent/50"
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
              <p className="truncate text-sm font-medium text-foreground/90">
                {channel.i18n?.name?.[language] || channel.name}
              </p>
              <p className="truncate text-xs leading-none text-muted-foreground/80">
                {channel.i18n?.description?.[language] || channel.description}
                {channel.i18n?.description?.[language] || channel.description}
                {channel.i18n?.description?.[language] || channel.description}
                {channel.i18n?.description?.[language] || channel.description}
              </p>
            </div>
          </div>
        </div>
      </button>
    </Link>
  );
}
