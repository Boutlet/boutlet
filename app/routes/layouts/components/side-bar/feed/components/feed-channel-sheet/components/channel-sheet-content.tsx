import { startTransition, useEffect, useRef, useState } from 'react';

import type { ChannelPreview } from '~/common/types/data.types';
import { DragScroll } from '~/components/ui/drag-scroll';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { channelsList } from '~/lib/api/channels/channels-list.api';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';

import { CHANNEL_GROUPS } from '../data/channel-groups';
import ChannelGroupItem from './channel-group-item';
import ChannelItem from './channel-item';

const ALL = 'ALL';
const JOINED = 'JOINED';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ChannelSheetContent({ open, onOpenChange }: Props) {
  const { t } = useRootLoaderData();
  const [text, setText] = useState('');
  //   const debounced = useDebounce(text, 300);

  const [selectedGroup, setSelectedGroup] = useState<string>(ALL);

  const [channels, setChannels] = useState<ChannelPreview[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fetchChannelsList = () => {
    if (isLoading) return;
    setIsLoading(true);
    channelsList({ orderBy: 'latest-post', limit: 40, ...(cursor && { cursor }) })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Channel list fetch failed');
        }
        if (!data.items) return;
        setChannels((prev) => [...prev, ...data.items]);
        setCursor(data.cursor || null);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsLoading(false);
      });
  };

  const { addFeedChannel, setFeedTab } = useFeedStore();
  const handleClickChannel = (channel: ChannelPreview) => {
    addFeedChannel(channel);
    setFeedTab(channel.id);
    onOpenChange(false);
  };

  // * 오픈시 로드
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        fetchChannelsList();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 닫기 시 초기화
  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setText('');
        setSelectedGroup(ALL);
        setChannels([]);
        setCursor(null);
      });
    }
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
    console.log('channels', channels);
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
          <ChannelGroupItem
            group={JOINED}
            selected={selectedGroup === JOINED}
            onClick={() => setSelectedGroup(JOINED)}
          />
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
          {/* {(isFetching || isMoreFetching) && (
            <div className="flex gap-3 bg-muted/80">
              <Skeleton className="size-6 rounded-full" />
            </div>
          )}
          {!isFetching && cryptos.length === 0 && (
            <div className="py-4 text-center text-sm text-foreground/70">
              {t.sideBar.feed.filterNoResults}
            </div>
          )} */}
          {/* {cursor && !isMoreFetching && <div ref={observerTarget} />} */}
        </div>
      </ScrollArea>
    </SheetContent>
  );
}
