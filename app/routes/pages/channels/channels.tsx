import { Mail, Plus } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { type HeadersFunction, useLocation, useRevalidator } from 'react-router';

import { channelsLoader } from '~/.server/controllers/channels/channels.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import {
  Popover,
  PopoverBody,
  PopoverCloseButton,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getLocalizedChannelName } from '~/lib/channels/channel-presentation';
import { CURATED_CHANNELS } from '~/lib/channels/curated-channels';
import { useUiTranslation } from '~/lib/i18n';
import { createUiTranslator, uiLanguage } from '~/lib/i18n/translate';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';

import type { Route } from './+types/channels';
import { ChannelDirectoryCard } from './components/channel-directory-card';
import { ChannelSidePanel } from './components/channel-side-panel';

export const handle = { ...pageSeoRouteHandle, sidePanel: 'page' } as const;
export const meta: Route.MetaFunction = ({ loaderData, error, location }) => {
  if (error || !loaderData) return [];
  const ui = createUiTranslator(loaderData.scope.language);
  const items = loaderData.channels.map((channel, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'CollectionPage',
      '@id': `https://www.boutlet.io/channels/${encodeURIComponent(channel.slug)}#webpage`,
      url: `https://www.boutlet.io/channels/${encodeURIComponent(channel.slug)}`,
      name: getLocalizedChannelName(channel, loaderData.scope.language),
    },
  }));
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl('/channels', location.pathname),
      name: ui('channels.metaTitle'),
      description: ui('channels.metaDescription'),
      language: uiLanguage(loaderData.scope.language),
      type: 'CollectionPage',
      ...(items.length
        ? { mainEntity: { '@type': 'ItemList', itemListElement: items } }
        : {}),
    }),
  );
};

export const loader = (args: Route.LoaderArgs) => channelsLoader(args);
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control':
    errorHeaders?.get('Cache-Control') ??
    loaderHeaders.get('Cache-Control') ??
    'private, no-store',
});

export default function ChannelsPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const location = useLocation();
  const { scope, channels, highlights, highlightErrors } = loaderData;
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const reload = useCallback(() => {
    void revalidator.revalidate();
  }, [revalidator]);
  const matchesViewer =
    scope.viewerId === (root?.user?.id ?? null) && scope.language === root?.lang;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') reload();
  }, [matchesViewer, revalidator.state, reload]);

  return (
    <section
      aria-label={ui('channels.channels_0bbf7')}
      className="@container mx-auto min-w-0 space-y-8"
    >
      {matchesViewer && <ChannelSidePanel />}
      <PageSeo
        title={ui('channels.metaTitle')}
        description={ui('channels.metaDescription')}
        locale={scope.language}
        canonicalUrl={getSitePageSeoUrl('/channels', location.pathname)}
      />
      <header className="space-y-6 px-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">
            {ui('channels.channels_0bbf7')}
          </h1>
          <Popover>
            <PopoverTrigger appearance="outline" tone="neutral" className="shrink-0">
              <Plus aria-hidden="true" strokeWidth={1.75} />
              {ui('channels.startAChannel_2e9aa')}
            </PopoverTrigger>
            <PopoverContent align="end" side="bottom" className="w-88">
              <PopoverCloseButton label={ui('channels.close_94b7d')} />
              <PopoverHeader>
                <PopoverTitle>{ui('channels.startingAChannel_3f13a')}</PopoverTitle>
                <PopoverDescription>
                  {ui('channels.duringSeason0WeReFocusingOnACuratedSet_c7208')}
                </PopoverDescription>
              </PopoverHeader>
              <PopoverBody className="space-y-3">
                <p>{ui('channels.sendUsYourChannelSTopicAndHowYouPlan_5e105')}</p>
                <a
                  href="mailto:support@boutlet.io"
                  className="inline-flex items-center gap-2 rounded-sm font-medium text-brand-text underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Mail aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  support@boutlet.io
                </a>
              </PopoverBody>
            </PopoverContent>
          </Popover>
        </div>
        <p className="text-base leading-relaxed text-muted-foreground">
          {ui('channels.findACommunityThatSharesYourInterests_d74ef')}
        </p>
      </header>
      <div className="grid grid-cols-1 gap-5 @min-[640px]:grid-cols-2 @min-[1040px]:grid-cols-3">
        {matchesViewer
          ? CURATED_CHANNELS.map((config) => (
              <ChannelDirectoryCard
                key={config.slug}
                config={config}
                channel={channels.find((channel) => channel.slug === config.slug) ?? null}
                highlight={highlights[config.slug] ?? null}
                highlightFailed={highlightErrors.includes(config.slug)}
                language={scope.language}
              />
            ))
          : CURATED_CHANNELS.map(({ slug }) => (
              <Skeleton
                key={slug}
                aria-label={ui('channels.loadingChannels_626a5')}
                className="h-136 w-full rounded-2xl"
              />
            ))}
      </div>
      {matchesViewer && highlightErrors.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground"
        >
          <p>{ui('channels.weCouldnTLoadTheFeaturedPostsForSomeChannels_a071e')}</p>
          <Button
            appearance="outline"
            tone="neutral"
            size="sm"
            onClick={reload}
            loading={revalidator.state !== 'idle'}
          >
            {ui('channels.tryAgain_0c767')}
          </Button>
        </div>
      )}
    </section>
  );
}

export function ErrorBoundary() {
  const ui = useUiTranslation();
  const revalidator = useRevalidator();
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">{ui('channels.channels_0bbf7')}</h1>
      <div role="alert" className="flex flex-col items-center gap-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">
          {ui('channels.weCouldnTLoadChannelsPleaseTryAgainShortly_c71b2')}
        </p>
        <Button
          appearance="outline"
          tone="neutral"
          onClick={() => void revalidator.revalidate()}
          loading={revalidator.state !== 'idle'}
        >
          {ui('channels.tryAgain_0c767')}
        </Button>
      </div>
    </section>
  );
}
