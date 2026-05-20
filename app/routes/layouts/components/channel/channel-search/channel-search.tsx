import { startTransition, useEffect, useRef, useState } from 'react';

import { ChannelTopic } from '~/common/channel';
import type { ChannelData } from '~/common/types/data.types';
import AddSquare from '~/components/svg/add-square.svg?react';
import { Button } from '~/components/ui/button';
import { DragScroll } from '~/components/ui/drag-scroll';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { useDebounce } from '~/hooks/use-debounce';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { cn } from '~/lib/utils';
import { useChannelCreateStore } from '~/stores/use-channel-create-store';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import ChannelItem from './components/channel-item';
import ChannelSkeleton from './components/channel-skeleton';
import ChannelTopicItem from './components/channel-topic-item';

interface Props {
  className?: string;
}

export default function ChannelSearch({ className }: Props) {
  const { t, user } = useRootLoaderData();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { channelOpen, setChannelOpen } = useSideBarStore();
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
    if (channelOpen) {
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
  }, [channelOpen]);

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

  const toast = useToast();
  const { tab, handleTabChange } = useSideBarStore();
  const { feedChannels, addFeedChannel, feedTab, setFeedTab } = useFeedStore();
  const handleItemClick = (channel: ChannelData) => {
    const isPrivate = channel.visibility === 'PRIVATE';
    const member = channel.members?.[0];

    if (isPrivate && member?.status !== 'ACTIVE') {
      return toast.add({
        title: '비공개 채널입니다.',
        description: '채널을 가입하면 컨텐츠를 확인할 수 있습니다.',
        type: 'warning',
      });
    }

    if (!feedChannels.some((c) => c.slug === channel.slug)) {
      addFeedChannel(channel);
    }
    if (feedTab !== channel.slug) {
      setFeedTab(channel.slug, false);
    }
    if (tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, true);
    }
    setChannelOpen(false);
  };

  // ? Debug
  useEffect(() => {
    // console.log('channels', channels);
  }, [channels]);

  return (
    <div
      className={cn(
        'flex h-full max-w-[calc(100vw-2rem)] flex-col gap-7 t:max-w-[calc(820px-4rem)]',
        className,
      )}
    >
      <div className="flex flex-col justify-between gap-4 t:flex-row">
        <div className="pt-1">
          <h1 className="text-2xl font-medium">채널 찾기</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            관심 있는 채널을 가입하거나 새로운 채널을 만들어보세요.
          </p>
        </div>
        <div className="flex w-fit flex-col gap-1 pt-1 pr-24">
          <p className="text-xs text-muted-foreground/90">찾는 채널이 없나요?</p>
          <Button
            size="lg"
            variant="secondary"
            className="text-sm!"
            onClick={() => setOpen(true)}
          >
            <AddSquare />새 채널 만들기
          </Button>
        </div>
      </div>

      <div className="flex w-full flex-1 flex-col gap-4">
        <div>
          <SearchInput
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="채널 검색"
          />
        </div>
        {/* 토픽 선택 */}
        <div className="h-auto w-full min-w-0 overflow-hidden">
          <DragScroll
            ref={tabScrollRef}
            showScrollbar={false}
            showEdgeFade
            containerClassName="min-w-max items-center gap-1.5"
          >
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
          </DragScroll>
        </div>
      </div>

      <ScrollArea
        ref={scrollRef}
        className={cn(
          'relative h-[calc(100dvh-400px)] w-full shrink grow t:h-[calc(100vh-500px)]',
          'before:pointer-events-none before:absolute before:inset-0 before:z-[-1] before:rounded-xl before:content-[""]',
        )}
      >
        <div className="flex flex-col gap-3 t:grid t:grid-cols-2">
          {channels?.map((channel) => (
            <ChannelItem key={channel.id} channel={channel} onClick={handleItemClick} />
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
      </ScrollArea>
    </div>
  );
}
