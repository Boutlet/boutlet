import { startTransition, useEffect, useRef, useState } from 'react';

import { CHANNEL_TOPIC_CATEGORY_MAP } from '~/common/channel';
import type { ChannelData } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { useDebounce } from '~/hooks/use-debounce';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import { CHANNEL_GROUPS } from '../data/channel-groups';
import ChannelGroupItem from './channel-group-item';
import ChannelItem from './channel-item';
import ChannelSkeleton from './channel-skeleton';

const ALL = 'ALL';
const JOINED = 'JOINED';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSheetContent({ open, onOpenChange }: Props) {
  const { t, user } = useRootLoaderData();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [text, setText] = useState('');
  const debounced = useDebounce(text, 300);
  const [selectedGroup, setSelectedGroup] = useState<string>(ALL);
  const [categories, setCategories] = useState<string[]>([]);
  const [channels, setChannels] = useState<ChannelData[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);

  // 채널 리스트 패칭
  const [isLoading, setIsLoading] = useState(false);
  const isInitialFetching = useRef(true);
  const fetchChannelsList = ({
    onlyJoined = false,
    categories,
    keyword,
    cursor,
  }: {
    onlyJoined?: boolean;
    categories?: string[];
    keyword?: string;
    cursor?: string | null;
  } = {}) => {
    if (isLoading) return;
    setIsLoading(true);
    channelsList({
      orderBy: 'latest-post',
      limit: 40,
      categories,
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
      categories,
      onlyJoined: selectedGroup === JOINED && !!user,
      keyword: debounced,
      cursor,
    });
  };
  const { observerTarget } = useObserver(channels, moreChannels, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 그룹 변경시
  useEffect(() => {
    let newCategories: string[] = [];
    if (selectedGroup === ALL || selectedGroup === JOINED) {
      newCategories = [];
    } else {
      newCategories = CHANNEL_TOPIC_CATEGORY_MAP[selectedGroup] || [];
    }
    setChannels([]);
    setCursor(null);
    setCategories(newCategories);
    fetchChannelsList({
      categories: newCategories,
      onlyJoined: selectedGroup === JOINED && !!user,
      keyword: debounced,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGroup]);

  // 검색어 변경시
  useEffect(() => {
    setChannels([]);
    setCursor(null);
    fetchChannelsList({
      categories,
      onlyJoined: selectedGroup === JOINED && !!user,
      keyword: debounced,
      cursor: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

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
        setSelectedGroup(ALL);
        setChannels([]);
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
  }, [selectedGroup]);

  // ? Debug
  useEffect(() => {
    // console.log('channels', channels);
  }, [channels]);

  return (
    <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 p-6 t:max-w-140!">
      <div>
        <SheetTitle>{t.sideBar.feed.tabSheet.title}</SheetTitle>
        <SheetDescription className="hidden t:block">
          {t.sideBar.feed.tabSheet.description}
        </SheetDescription>
      </div>
      <div className="flex gap-2">
        <SearchInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="채널 검색"
        />
      </div>
      <div className="h-13 min-w-0 overflow-hidden">
        <DragScroll
          ref={tabScrollRef}
          showScrollbar={false}
          showEdgeFade
          containerClassName="min-w-max items-center gap-1"
        >
          <ChannelGroupItem
            group={ALL}
            selected={selectedGroup === ALL}
            onClick={() => setSelectedGroup(ALL)}
          />
          {user && (
            <ChannelGroupItem
              group={JOINED}
              selected={selectedGroup === JOINED}
              onClick={() => setSelectedGroup(JOINED)}
            />
          )}
          {CHANNEL_GROUPS.map((group) => (
            <ChannelGroupItem
              key={group}
              group={group}
              selected={selectedGroup === group}
              onClick={() => setSelectedGroup(group)}
            />
          ))}
        </DragScroll>
      </div>

      <ScrollArea
        ref={scrollRef}
        className={cn(
          'relative h-[calc(100dvh-400px)] w-full shrink grow t:h-[calc(100vh-500px)]',
          'before:pointer-events-none before:absolute before:inset-0 before:z-[-1] before:rounded-xl before:content-[""]',
        )}
      >
        <div className="flex flex-col gap-3">
          {channels.map((channel) => (
            <ChannelItem
              key={channel.id}
              channel={channel}
              onClick={handleClickChannel}
            />
          ))}
          {isLoading && <ChannelSkeleton />}
          {!isLoading && channels.length === 0 && (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {t.sideBar.feed.tabSheet.noChannels}
            </div>
          )}
          {cursor && !isLoading && <div ref={observerTarget} />}
        </div>
      </ScrollArea>
    </SheetContent>
  );
}
