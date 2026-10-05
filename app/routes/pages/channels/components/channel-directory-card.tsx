import { ArrowUpRight } from 'lucide-react';
import { Blurhash } from 'react-blurhash';
import { Link } from 'react-router';

import type { ChannelData } from '~/common/types/data.types';
import type { FileRenderCache } from '~/common/types/render-cache.types';
import { getPostArticlePreview } from '~/components/domain/post/post-item/utils/post-article-preview';
import { LazyImage } from '~/components/ui/patterns/lazy-image';
import type { ChannelHighlightPost } from '~/lib/channels/channel-directory.types';
import {
  getChannelCategoryLabels,
  getLocalizedChannelDescription,
  getLocalizedChannelName,
} from '~/lib/channels/channel-presentation';
import type { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import { useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import { formatCount } from '~/lib/numbers/format-count';
import { getPostPath } from '~/lib/utils';

import { ChannelCategoryIcon } from './channel-category-icon';

type CuratedChannel = (typeof CURATED_CHANNELS)[number];

export type ChannelDirectoryCardProps = {
  config: CuratedChannel;
  channel: ChannelData | null;
  highlight: ChannelHighlightPost | null;
  highlightFailed: boolean;
  language: string;
};

function ChannelBanner({
  config,
  channel,
}: Pick<ChannelDirectoryCardProps, 'config' | 'channel'>) {
  const ui = useUiTranslation();
  const cache = channel?.coverFile?.renderCache as FileRenderCache | null;
  const source = [
    cache?.imageVariants?.large,
    cache?.preview,
    cache?.imageVariants?.medium,
    cache?.original,
    cache?.thumbnails?.lg,
  ].find((candidate) => candidate?.url);
  const fallback = (
    <div className="h-full w-full bg-linear-to-br from-brand-soft via-brand-soft to-neutral-soft" />
  );

  return (
    <div className="relative isolate aspect-5/2 overflow-hidden rounded-xl bg-brand-soft">
      {source?.url ? (
        <>
          <LazyImage
            src={source.url}
            alt=""
            className="absolute inset-0 h-full w-full"
            imageClassName="object-cover"
            placeholder={
              cache?.original?.blurhash ? (
                <Blurhash hash={cache.original.blurhash} width="100%" height="100%" />
              ) : (
                fallback
              )
            }
            errorFallback={fallback}
          />
          <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-black/10" />
        </>
      ) : (
        <>
          <div className="absolute inset-0">{fallback}</div>
          <div className="absolute -top-10 -right-8 size-44 rounded-full border border-brand-border/50" />
          <ChannelCategoryIcon
            slug={config.slug}
            className="absolute top-5 right-5 size-6 text-brand-text"
          />
        </>
      )}
      <span
        className={`absolute right-5 bottom-5 left-5 text-3xl leading-tight font-semibold tracking-tight wrap-anywhere ${source?.url ? 'text-white' : 'text-brand-text'}`}
      >
        {ui(config.category)}
      </span>
    </div>
  );
}

export function ChannelDirectoryCard({
  config,
  channel,
  highlight,
  highlightFailed,
  language,
}: ChannelDirectoryCardProps) {
  const ui = useUiTranslation();
  const href = getLocalizedSitePath(`/channels/${config.slug}`, language);
  const preview = highlight ? getPostArticlePreview(highlight, language) : null;
  const channelName = channel ? getLocalizedChannelName(channel, language) : null;
  const channelDescription = channel
    ? getLocalizedChannelDescription(channel, language)
    : null;
  const categories = getChannelCategoryLabels(
    channel?.categories ?? [],
    ui(config.category),
    language,
  );

  return (
    <article className="flex h-full min-w-0 flex-col rounded-2xl border border-border-subtle bg-surface-raised p-2">
      {channel ? (
        <Link
          to={href}
          aria-label={ui('channels.viewTheValueChannel_e6078', {
            p0: channelName,
          })}
          className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <ChannelBanner config={config} channel={channel} />
        </Link>
      ) : (
        <ChannelBanner config={config} channel={null} />
      )}

      <div className="flex flex-1 flex-col px-3 pt-5 pb-3 sm:px-4 sm:pt-6 sm:pb-4">
        <div className="space-y-3">
          <p className="text-xs leading-relaxed font-medium text-brand-text">
            {categories.join(' · ')}
          </p>
          <h2 className="text-xl leading-snug font-semibold tracking-tight wrap-anywhere">
            {channel ? (
              <Link
                to={href}
                className="rounded-sm outline-none hover:text-brand-text focus-visible:ring-2 focus-visible:ring-ring"
              >
                {channelName}
              </Link>
            ) : (
              ui(config.category)
            )}
          </h2>
          <p className="line-clamp-3 min-h-17 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
            {channel
              ? channelDescription || ui('channels.shareYourStoriesOnThisTopic_dee29')
              : ui('channels.thisChannelIsGettingReady_74c99')}
          </p>
          {channel && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ui('channels.newPostCount', {
                count: formatCount(channel.recentPostCount, language),
              })}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-1 flex-col border-t border-border-subtle pt-4">
          <h3 className="text-xs font-medium text-muted-foreground">
            {ui('channels.whatWeReTalkingAbout_210b2')}
          </h3>
          {highlight && preview ? (
            <Link
              to={getPostPath(highlight)}
              className="mt-3 flex flex-1 flex-col rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-surface-raised"
            >
              <p className="line-clamp-2 text-base leading-snug font-medium wrap-anywhere hover:text-brand-text">
                {preview.title || preview.description || ui('channels.viewPost_b3072')}
              </p>
            </Link>
          ) : (
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
              {!channel
                ? ui('channels.discoverStoriesHereWhenTheChannelOpens_44088')
                : highlightFailed
                  ? ui('channels.weCouldnTLoadTheFeaturedPost_26b3b')
                  : ui('channels.noStoriesHereYet_47c5d')}
            </p>
          )}
        </div>

        {channel ? (
          <Link
            to={href}
            aria-label={ui('channels.viewTheValueChannel_e6078', {
              p0: channelName,
            })}
            className="mt-5 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-text transition-colors outline-none hover:bg-brand-soft-hover focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            {ui('channels.viewChannel_f36e1')}
            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </Link>
        ) : (
          <span className="mt-5 flex min-h-11 items-center rounded-xl bg-neutral-soft px-4 py-3 text-sm text-muted-foreground">
            {ui('channels.channelComingSoon_89b7a')}
          </span>
        )}
      </div>
    </article>
  );
}
