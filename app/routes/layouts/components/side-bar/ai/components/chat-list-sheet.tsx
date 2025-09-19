import { useEffect, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import { useDebounce } from '~/hooks/use-debounce';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { formatQuery } from '~/lib/utils';
import type { loader } from '~/routes/ai/ai-chat-list';

import ChatListItem from './chat-list-item';
import ChatListRemoveDialog from './chat-list-remove-dialog';
import ChatListSkeleton from './chat-list-skeleton';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recentlyAiChats: ClientAiChat[];
  changeActiveAiChat: (chat: ClientAiChat | null) => void;
}

export default function ChatListSheet({
  open,
  onOpenChange,
  recentlyAiChats,
  changeActiveAiChat,
}: Props) {
  const { t } = useRootLoaderData();
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebounce(keyword, 400);

  // * 채팅 목록
  const [chats, setChats] = useState<ClientAiChat[]>([]);
  const [offset, setOffset] = useState<null | number>(null);
  const [total, setTotal] = useState(0);
  const [isSearched, setIsSearched] = useState(false);
  const { fetcher, isLoading: isFetching } = useEasyFetcher<typeof loader>((data) => {
    if (data.message) return console.error(data.message);
    setChats((prev) => [...prev, ...data.items]);
    setTotal(data.total ?? 0);
    setIsSearched(!!debouncedKeyword);
    setOffset(data.offset ?? null);
  });

  // * 무한 스크롤
  const { observerTarget } = useObserver(
    chats,
    () => {
      fetcher.load(
        `/ai/chats?${formatQuery({
          limit: 15,
          offset,
          ...(debouncedKeyword && { keyword: debouncedKeyword }),
        })}`,
      );
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 검색
  const { fetcher: searchFetcher, isLoading: isSearching } = useEasyFetcher<
    typeof loader
  >((data) => {
    if (data.message) return console.error(data.message);
    setChats(data.items);
    setTotal(data.total ?? 0);
    setIsSearched(!!debouncedKeyword);
    setOffset(data.offset ?? null);
  });
  useEffect(() => {
    setChats([]);
    searchFetcher.load(
      `/ai/chats?${formatQuery({
        limit: 15,
        offset: 0,
        ...(debouncedKeyword && { keyword: debouncedKeyword }),
      })}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKeyword]);

  // 로딩 플래그
  const isLoading = isFetching || isSearching;

  // * 초기화
  useEffect(() => {
    if (recentlyAiChats.length > 0) {
      searchFetcher.load(
        `/ai/chats?${formatQuery({
          limit: 15,
          offset: 0,
        })}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentlyAiChats]);
  useEffect(() => {
    if (!open) setKeyword('');
  }, [open]);

  // * 챗 삭제 다이얼로그
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);
  const [removeChat, setRemoveChat] = useState<ClientAiChat | null>(null);
  const handleRemove = (chat: ClientAiChat) => {
    setRemoveChat(chat);
    setIsRemoveDialogOpen(true);
  };

  // ? Debug
  useEffect(() => {
    // console.log('keyword', keyword);
  }, [keyword]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col gap-5 p-6 t:max-w-[480px]!">
        <div>
          <SheetTitle>{t.sideBar.ai.allAiChats}</SheetTitle>
        </div>
        <div>
          <SearchInput
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t.sideBar.ai.searchPlaceholder}
          />
        </div>
        <div>
          <SheetDescription>
            {isSearched
              ? `${total}${t.sideBar.ai.searchResults}`
              : `${t.sideBar.ai.total}${total}${t.sideBar.ai.chatSessions}`}
          </SheetDescription>
        </div>
        <ScrollArea className="h-[calc(100vh-500px)] w-full shrink-1 grow-1">
          <div className="flex flex-col gap-4">
            {chats.map((chat, i) => (
              <ChatListItem
                key={i}
                chat={chat}
                onClick={() => {
                  if (!isRemoveDialogOpen) {
                    changeActiveAiChat(chat);
                    onOpenChange(false);
                  }
                }}
                onRemove={handleRemove}
              />
            ))}
            {isLoading &&
              Array.from({ length: 15 }).map((_, i) => <ChatListSkeleton key={i} />)}
            {!isLoading && offset !== null && <div ref={observerTarget} />}
          </div>
        </ScrollArea>
      </SheetContent>

      {/* 삭제 다이얼로그 */}
      <ChatListRemoveDialog
        open={isRemoveDialogOpen}
        onOpenChange={setIsRemoveDialogOpen}
        chat={removeChat}
      />
    </Sheet>
  );
}
