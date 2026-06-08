import { startTransition, useEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { channelSettingsLoader } from '~/.server/controllers/home/channel.controller';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useLanguage } from '~/hooks/use-language';
import useQueries from '~/hooks/use-queries';
import { mergeMeta } from '~/lib/meta';
import { cn } from '~/lib/utils';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import useChannelSettingsLoaderData from '../hooks/use-channel-settings-loader-data';
import ChannelSettingsAdvanced from './components/channel-settings-advanced';
import ChannelSettingsInfo from './components/channel-settings-info';
import ChannelSettingsPermissions from './components/channel-settings-permissions';

export const loader = async (args: LoaderFunctionArgs) => {
  return channelSettingsLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    {
      title: loaderData.channel?.name
        ? `${loaderData.channel.name} | ${loaderData.t.meta.title}`
        : loaderData.t.meta.title,
    },
    {
      name: 'description',
      content: loaderData.channel?.description || loaderData.t.meta.description,
    },
  ];
};

export default function ChannelSettingsPage() {
  const { t, channel } = useChannelSettingsLoaderData();
  const [language] = useLanguage();

  const [queries, setQueries] = useQueries<{
    tab?: 'general' | 'permissions' | 'advanced';
  }>();
  const [tab, setTab] = useState<'general' | 'permissions' | 'advanced'>(
    queries.tab || 'general',
  );
  useEffect(() => {
    setQueries((params) => {
      params.set('tab', tab);
      return params;
    });
  }, [tab, setQueries]);
  useEffect(() => {
    startTransition(() => {
      setTab(queries.tab || 'general');
    });
  }, [queries.tab]);

  // 스크롤 체크
  const SCROLL_THRESHOLD = 48;
  const [scrolled, setScrolled] = useState(false);
  const rootEl = useRootScrollStore((s) => s.rootEl);
  useEffect(() => {
    if (!rootEl) return;
    const handleScroll = () => {
      const scrollTop = rootEl.scrollTop;
      setScrolled((prev) => {
        if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
        if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
        return prev;
      });
    };
    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl]);

  const name = (channel.i18n as any)?.name?.[language] || channel.name;
  const avatarRenderCache = (channel.currentAvatar as any)?.renderCache;

  return (
    <div className="flex h-full w-full justify-center pt-10 pb-20 d:pt-0 d:pb-0">
      <div className="@container relative bottom-5 flex h-full w-full max-w-142 flex-col gap-4">
        {/* 채널 헤더 - 아바타와 이름 */}
        <div className="flex items-center gap-2 px-4 d:px-0">
          <Link to={`/channels/${encodeURIComponent(channel.slug)}`}>
            <Avatar
              src={
                avatarRenderCache?.derivatives?.md?.url ||
                avatarRenderCache?.original?.url
              }
              fallback={
                avatarRenderCache?.original?.blurhash ? (
                  <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                ) : (
                  name.substring(0, 2)
                )
              }
              className="size-6.5 rounded-md text-xs! text-foreground/60"
            />
          </Link>
          <div className="flex min-w-0 shrink gap-4 truncate">
            <p className="text-base leading-none font-medium tracking-tight whitespace-nowrap text-foreground/90 @sm:tracking-normal">
              {name}
            </p>
            <p className="text-base leading-none text-muted-foreground/90">
              {t.settings.subject}
            </p>
          </div>
        </div>

        <Tabs
          defaultValue="general"
          value={tab}
          onValueChange={setTab}
          variant="capsule-underline"
          className="gap-0"
        >
          {/* 채널 헤더 */}
          <div
            className={cn(
              'sticky top-10 z-10 bg-background-home pt-3.5 transition-shadow duration-75 d:top-0',
              { 'border-b': scrolled },
            )}
          >
            {/* 총 멤버, 검색, 정렬 */}
            <TabsList
              className={cn('z-10 w-full')}
              indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
            >
              <TabsTrigger
                value="general"
                className="min-h-8 text-sm tracking-tight data-active:text-primary/80 @6xl:text-base @6xl:tracking-normal"
              >
                {t.settings.tabs.general}
              </TabsTrigger>
              <TabsTrigger
                value="permissions"
                className="min-h-8 text-sm tracking-tight data-active:text-primary/80 @6xl:text-base @6xl:tracking-normal"
              >
                {t.settings.tabs.permissions}
              </TabsTrigger>
              <TabsTrigger
                value="advanced"
                className="min-h-8 text-sm tracking-tight data-active:text-primary/80 @6xl:text-base @6xl:tracking-normal"
              >
                {t.settings.tabs.advanced}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* 상세정보 탭 내용 */}
          <SmoothFadeIn offsetX={0} replayKey={tab}>
            <TabsContent value="general" className="pb-8" keepMounted>
              <ChannelSettingsInfo />
            </TabsContent>
            <TabsContent value="permissions" className="pb-8" keepMounted>
              <ChannelSettingsPermissions />
            </TabsContent>
            <TabsContent value="advanced" className="pb-8" keepMounted>
              <ChannelSettingsAdvanced />
            </TabsContent>
          </SmoothFadeIn>
        </Tabs>
      </div>
    </div>
  );
}
