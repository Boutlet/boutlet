import { startTransition, useEffect, useRef, useState } from 'react';

import { ChannelTopic } from '~/common/channel';
import type { ChannelData } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { useDebounce } from '~/hooks/use-debounce';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import ChannelGroupItem from './channel-group-item';
import ChannelItem from './channel-item';
import ChannelSkeleton from './channel-skeleton';

const ALL = 'ALL';
const JOINED = 'JOINED';
type SelectedTopic = ChannelTopic | 'ALL' | 'JOINED';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSheetContent({ open, onOpenChange }: Props) {
  const { t, user } = useRootLoaderData();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [text, setText] = useState('');
  const debounced = useDebounce(text, 300);
  const [selectedTopic, setSelectedTopic] = useState<SelectedTopic>(ALL);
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
    topic?: ChannelTopic;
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
      topic:
        selectedTopic !== ALL && selectedTopic !== JOINED ? selectedTopic : undefined,
      onlyJoined: selectedTopic === JOINED && !!user,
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
      topic:
        selectedTopic !== ALL && selectedTopic !== JOINED ? selectedTopic : undefined,
      onlyJoined: selectedTopic === JOINED && !!user,
      keyword: debounced,
      cursor: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, selectedTopic]);

  const { feedChannels, addFeedChannel, feedTab, setFeedTab } = useFeedStore();
  const handleClickChannel = (channel: ChannelData) => {
    if (!feedChannels.some((c) => c.slug === channel.slug)) {
      addFeedChannel(channel);
    }
    if (feedTab !== channel.slug) {
      setFeedTab(channel.slug, false);
    }
    onOpenChange(false);
  };

  // * 채널 시트 열 때마다 초기화
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        fetchChannelsList();
      });
    } else {
      startTransition(() => {
        setText('');
        setSelectedTopic(ALL);
        setChannels(null);
        setCursor(null);
        isInitialFetching.current = true;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

  // 스크롤 체크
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
    <SheetContent className="max-h-[calc(100dvh-32px)] w-[calc(100vw-1rem)] -translate-x-2 pt-6 pb-3 t:max-w-140! t:pb-6">
      <div
        className={cn(
          'scroll-stable flex h-full flex-col justify-start gap-5 overflow-y-auto px-3 t:px-4',
        )}
        ref={scrollRef}
        onScroll={handleScroll}
      >
        <div className="px-4 t:px-2">
          <SheetTitle>{t.sideBar.feed.tabSheet.title}</SheetTitle>
          <SheetDescription className="hidden t:block">
            {t.sideBar.feed.tabSheet.description}
          </SheetDescription>
        </div>
        <div
          className={cn(
            'sticky top-0 z-10 rounded-sm bg-popover pt-3.5 transition-shadow duration-75',
            {
              'shadow-[0_8px_14px_-6px_var(--border)] dark:shadow-[0_14px_20px_-8px_var(--background)]':
                scrolled,
            },
          )}
        >
          <div className="h-13 min-w-0 overflow-hidden">
            <DragScroll
              ref={tabScrollRef}
              hoverShowScrollbar
              showEdgeFade
              containerClassName="min-w-max items-center gap-1"
            >
              <ChannelGroupItem
                topic={ALL}
                selected={selectedTopic === ALL}
                onClick={() => setSelectedTopic(ALL)}
              />
              {user && (
                <ChannelGroupItem
                  topic={JOINED}
                  selected={selectedTopic === JOINED}
                  onClick={() => setSelectedTopic(JOINED)}
                />
              )}
              {Object.values(ChannelTopic).map((topic) => (
                <ChannelGroupItem
                  key={topic}
                  topic={topic}
                  selected={selectedTopic === topic}
                  onClick={() => setSelectedTopic(topic)}
                />
              ))}
            </DragScroll>
          </div>
          <div className="flex gap-2">
            <SearchInput
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.sideBar.feed.tabSheet.searchPlaceholder}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 px-1 t:px-2">
          {channels?.map((channel) => (
            <ChannelItem
              key={channel.id}
              channel={channel}
              onClick={handleClickChannel}
            />
          ))}
          {isLoading && <ChannelSkeleton />}
          {!isLoading && channels?.length === 0 && (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {t.sideBar.feed.tabSheet.noChannels}
            </div>
          )}
          {cursor && !isLoading && <div ref={observerTarget} />}
        </div>
      </div>
    </SheetContent>
  );
}
