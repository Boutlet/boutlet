import { XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { CRYPTO_NEWS_SLUG } from '~/common/channel';
import { SmoothFadeIn } from '~/components/motion/smooth-fade-in';
import FeedThin from '~/components/svg/feed-thin.svg?react';
import PenPost from '~/components/svg/pen-post.svg?react';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import { Tabs, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import FeedChannelSheet from './components/feed-channel-sheet/feed-channel-sheet';
import FeedHeader from './components/feed-header';
import FeedNews from './components/feed-news/feed-news';
import FeedPosts from './components/feed-posts/feed-posts';
import NewPosts from './components/new-posts';

interface Props {
  scrollRef: React.RefObject<HTMLDivElement>;
  scrolled: boolean;
}

export default function FeedTabPage({ scrollRef, scrolled }: Props) {
  const { t, user } = useRootLoaderData();
  const {
    feedChannels,
    removeFeedChannel,
    feedTab,
    setFeedTab,
    newPostsCount,
    channelFeeds,
    setNewPostsCount,
    setChannelNewPostsCount,
  } = useFeedStore();
  const { setLoginOpen, setWritePostOpen } = useSideBarStore();
  const [language] = useLanguage();

  // * 피드 작성 다이얼로그
  const handleNoteDialogOpen = () => {
    if (!user) return setLoginOpen(true);
    setWritePostOpen(true);
  };

  // * 탭 채널 제거
  const handleRemoveChannel = (channelId: string, channelSlug: string) => {
    removeFeedChannel(channelId);
    if (feedTab === channelSlug) {
      setFeedTab(FEED);
    }
  };
  useEffect(() => {
    if (!feedTab) setFeedTab(FEED);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedTab]);

  const displayNewPostsCount =
    !feedTab || feedTab === FEED
      ? newPostsCount
      : (channelFeeds[feedTab]?.newPostsCount ?? null);

  const clearNewPostsBanner = () => {
    if (!feedTab || feedTab === FEED) {
      setNewPostsCount(null);
    } else {
      setChannelNewPostsCount(feedTab, null);
    }
  };

  // * 탭 스크롤 위치 조정
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const container = tabScrollRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    if (!activeTab) return;
    activeTab.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [feedTab]);

  return (
    <Tabs
      value={feedTab}
      onValueChange={(value) => setFeedTab(value, true)}
      variant="underline"
      className="relative w-full"
    >
      <FeedHeader
        scrolled={scrolled}
        className="justify-start bg-input"
        data-feed-header="true"
      >
        {/* 탭 리스트 */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <DragScroll
            ref={tabScrollRef}
            showScrollbar={false}
            showEdgeFade
            className="h-12 w-full"
            containerClassName="min-w-max items-center gap-1"
          >
            <TabsList
              className="h-12 w-max min-w-max shrink-0 flex-nowrap p-0"
              indicatorClassName="h-[2px] rounded-[1px] bg-primary dark:bg-primary/80"
            >
              <TabsTrigger
                value={FEED}
                className="h-12 shrink-0 px-2 data-active:text-primary dark:data-active:text-primary/80"
              >
                <div className="flex items-center gap-1.5">
                  <FeedThin className="size-5" />
                  {t.sideBar.feed.tabs.feed}
                </div>
              </TabsTrigger>

              {feedChannels?.map((channel) => (
                <TabsTrigger
                  key={channel.id}
                  value={channel.slug}
                  className="h-12 shrink-0 px-2 data-active:text-primary dark:data-active:text-primary/80"
                >
                  <div className="flex max-w-40 min-w-30 items-center">
                    {channel.currentAvatar?.renderCache && (
                      <Avatar
                        src={
                          (channel.currentAvatar?.renderCache as any)?.derivatives?.sm
                            ?.url ||
                          (channel.currentAvatar?.renderCache as any)?.original?.url
                        }
                        fallback={
                          (channel.currentAvatar?.renderCache as any)?.original
                            ?.blurhash ? (
                            <AvatarBlurhash
                              hash={
                                (channel.currentAvatar.renderCache as any).original
                                  .blurhash
                              }
                            />
                          ) : (
                            channel.name.substring(0, 2)
                          )
                        }
                        className="mr-2 size-5 rounded-md"
                      />
                    )}
                    <span className="grow truncate text-left">
                      {channel.i18n?.name?.[language] || channel.name}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs-fit"
                      className="ml-1.5 text-muted-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveChannel(channel.id, channel.slug);
                      }}
                    >
                      <XIcon className="size-3.25" />
                    </Button>
                  </div>
                </TabsTrigger>
              ))}
            </TabsList>

            <FeedChannelSheet />
          </DragScroll>
        </div>

        {/* 우측 기능 버튼 */}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={handleNoteDialogOpen}
            className="gap-1.75 px-3 text-sm tracking-tight text-foreground/90 hover:bg-primary/5 hover:text-primary"
          >
            <PenPost />
            {t.sideBar.feed.post.postButton}
          </Button>
        </div>
        {displayNewPostsCount && (
          <NewPosts
            count={displayNewPostsCount}
            scrollRef={scrollRef}
            onAfterScrollToTop={clearNewPostsBanner}
          />
        )}
      </FeedHeader>

      {/* 탭 내용 */}
      <SmoothFadeIn
        replayKey={feedTab}
        offsetX={0}
        filterDuration={0.2}
        opacityDuration={0.14}
      >
        {feedTab === CRYPTO_NEWS_SLUG ? (
          <FeedNews scrollRef={scrollRef} />
        ) : (
          <FeedPosts scrollRef={scrollRef} />
        )}
      </SmoothFadeIn>
    </Tabs>
  );
}
