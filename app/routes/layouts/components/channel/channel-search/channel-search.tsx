import { startTransition, useEffect, useRef, useState } from 'react';

import { ChannelTopic } from '~/common/channel';
import type { ChannelData } from '~/common/types/data.types';
import AddSquare from '~/components/svg/add-square.svg?react';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import SearchInput from '~/components/ui/search-input';
import { TooltipProvider } from '~/components/ui/tooltip';
import { useDebounce } from '~/hooks/use-debounce';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { cn } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import type { ChannelDialogType } from '../channel-dialog';
import { useChannelCreateStore } from '../stores/use-channel-create-store';
import ChannelItem from './components/channel-item';
import ChannelSkeleton from './components/channel-skeleton';
import ChannelTopicItem from './components/channel-topic-item';

interface Props {
  type: ChannelDialogType;
  className?: string;
}

export default function ChannelSearch({ type, className }: Props) {
  const { t, user } = useRootLoaderData();
  const { channelOpen, setChannelOpen } = useSideBarStore();
  const { channelOpen: channelOpenSideMenu, setChannelOpen: setChannelOpenSideMenu } =
    useSideMenuStore();
  const { setOpen } = useChannelCreateStore();

  const [text, setText] = useState('');
  const debounced = useDebounce(text, 300);
  const [selectedTopic, setSelectedTopic] = useState<ChannelTopic | null>(null);
  const [channels, setChannels] = useState<ChannelData[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);

  // 채널 리스트 패칭
  const [isLoading, setIsLoading] = useState(false);
  const isInitialFetching = useRef(true);
  const fetchChannelsList = ({
    onlyJoined = false,
    topic,
    keyword,
    cursor,
  }: {
    onlyJoined?: boolean;
    topic?: ChannelTopic | null;
    keyword?: string;
    cursor?: string | null;
  } = {}) => {
    if (isLoading) return;
    setIsLoading(true);
    channelsList({
      orderBy: 'latest-post',
      limit: 40,
      ...(topic && { topic }),
      ...(onlyJoined && user && { onlyJoined: true }),
      ...(keyword && { keyword }),
      ...(cursor && { cursor }),
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Channel list fetch failed');
        }
        if (!data.items) return;
        if (isInitialFetching.current) {
          isInitialFetching.current = false;
          if (cursor) {
            setChannels((prev) => [...prev, ...data.items]);
          } else {
            setChannels(data.items);
          }
          setCursor(data.cursor || null);
          return;
        }
        document.startViewTransition(() => {
          if (cursor) {
            setChannels((prev) => [...prev, ...data.items]);
          } else {
            setChannels(data.items);
          }
          setCursor(data.cursor || null);
        });
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsLoading(false);
      });
  };

  // 무한스크롤
  const moreChannels = () => {
    if (!cursor) return;
    fetchChannelsList({
      topic: selectedTopic,
      keyword: debounced,
      cursor,
    });
  };
  const { observerTarget } = useObserver(channels ?? [], moreChannels, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 토픽/검색어 변경시
  useEffect(() => {
    setChannels(null);
    setCursor(null);
    fetchChannelsList({
      topic: selectedTopic,
      keyword: debounced,
      cursor: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, selectedTopic]);

  // * 채널 시트 열 때마다 초기화
  useEffect(() => {
    if (channelOpen || channelOpenSideMenu) {
      startTransition(() => {
        fetchChannelsList();
      });
    } else {
      startTransition(() => {
        setText('');
        setSelectedTopic(null);
        setChannels(null);
        setCursor(null);
        isInitialFetching.current = true;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelOpen, channelOpenSideMenu]);

  // * 탭 스크롤 위치 조정
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const container = tabScrollRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!activeTab) return;
    activeTab.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [selectedTopic]);

  const handleCloseChannelSheet = () => {
    if (type === 'side-menu') {
      setChannelOpenSideMenu(false);
    } else {
      setChannelOpen(false);
    }
  };

  // 스크롤 체크
  const scrollRef = useRef<HTMLDivElement>(null);
  const SCROLL_THRESHOLD = 48;
  const [scrolled, setScrolled] = useState(false);
  const handleScroll = () => {
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    setScrolled((prev) => {
      if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
      if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
      return prev;
    });
  };

  return (
    <div
      className={cn(
        'scroll-stable flex h-[calc(100dvh-5.5rem)] w-full flex-col gap-6 overflow-y-auto',
        className,
      )}
      ref={scrollRef}
      onScroll={handleScroll}
    >
      <div className="flex flex-col justify-between gap-4 px-4 t:flex-row t:px-6">
        <div className="pt-1">
          <h1 className="text-2xl font-medium">{t.channel.search.findChannels}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t.channel.search.findChannelsDescription}
          </p>
        </div>
        <div className="flex w-fit flex-col gap-1 pt-1 pr-24">
          <p className="text-xs text-muted-foreground/90">
            {t.channel.search.noChannelFound}
          </p>
          <Button
            size="lg"
            variant="secondary"
            className="text-sm!"
            onClick={() => setOpen(true)}
          >
            <AddSquare />
            {t.channel.search.addNewChannel}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          'sticky top-0 z-10 flex w-full flex-col gap-2 rounded-sm bg-popover px-2 pt-3.5 transition-shadow duration-75 t:px-4',
        )}
      >
        {/* 토픽 선택 */}
        <div className="h-auto w-full min-w-0 overflow-hidden">
          <DragScroll
            ref={tabScrollRef}
            hoverShowScrollbar
            showEdgeFade
            containerClassName="min-w-max items-center gap-1.5"
          >
            <TooltipProvider delay={300}>
              <ChannelTopicItem
                topic="ALL"
                selected={selectedTopic === null}
                onClick={() => setSelectedTopic(null)}
              />
              {Object.values(ChannelTopic).map((topic) => (
                <ChannelTopicItem
                  key={topic}
                  topic={topic}
                  selected={selectedTopic === topic}
                  onClick={() => setSelectedTopic(topic)}
                />
              ))}
            </TooltipProvider>
          </DragScroll>
        </div>
        <div
          className={cn({
            'shadow-[0_8px_14px_-6px_var(--border)] dark:shadow-[0_14px_20px_-8px_var(--background)]':
              scrolled,
          })}
        >
          <SearchInput
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.channel.search.searchPlaceholder}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 px-3 t:grid t:grid-cols-2 t:px-6">
        {channels?.map((channel) => (
          <ChannelItem
            key={channel.id}
            channel={channel}
            type={type}
            closeChannelSheet={handleCloseChannelSheet}
          />
        ))}
        {isLoading && <ChannelSkeleton />}
        {!isLoading && channels?.length === 0 && (
          <div className="py-10 text-center text-sm text-muted-foreground t:col-span-2">
            {selectedTopic === null
              ? t.channel.search.noChannels
              : t.channel.search.noChannelsInTopic}
          </div>
        )}
        {cursor && !isLoading && <div ref={observerTarget} />}
      </div>
    </div>
  );
}
