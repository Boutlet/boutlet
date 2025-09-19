import { useState } from 'react';
import { FiPlusCircle } from 'react-icons/fi';
import { MdFormatListBulleted } from 'react-icons/md';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import ChatListSheet from './chat-list-sheet';

interface Props {
  recentlyAiChats: ClientAiChat[];
  activeAiChat: ClientAiChat | null;
  changeActiveAiChat: (chat: ClientAiChat | null) => void;
  isAiChatLoading: boolean;
  isStreaming: boolean;
  className?: string;
}

export default function ChatHeader({
  recentlyAiChats,
  activeAiChat,
  changeActiveAiChat,
  isAiChatLoading,
  isStreaming,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const [isChatListOpen, setIsChatListOpen] = useState(false);

  return (
    <div
      className={cn(
        'sticky top-0 z-10',
        'flex justify-between gap-4 bg-input/95 py-2 pr-4 pl-2 text-foreground d:bg-input',
        className,
      )}
    >
      {/* 현재 채팅 세션과 채팅 메뉴 */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={(props) => (
            <Button
              variant="ghost"
              className="shrink-1 grow-1 justify-start truncate"
              disabled={isStreaming}
              {...props}
            >
              <p className={cn('truncate', { 'text-muted-foreground': !activeAiChat })}>
                {activeAiChat?.title || t.sideBar.ai.previousChats}
              </p>
            </Button>
          )}
        />
        <DropdownMenuContent align="start" className="max-w-87 min-w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t.sideBar.ai.recentChats}</DropdownMenuLabel>
            {recentlyAiChats.map((chat) => (
              <DropdownMenuCheckboxItem
                key={chat.id}
                checked={activeAiChat?.id === chat.id && !isAiChatLoading}
                onClick={() => activeAiChat?.id !== chat.id && changeActiveAiChat(chat)}
                closeOnClick={true}
              >
                {chat.title || chat.id}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setIsChatListOpen(true)}>
              <MdFormatListBulleted />
              {t.sideBar.ai.allChats}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => changeActiveAiChat(null)}>
              <FiPlusCircle />
              {t.sideBar.ai.newChat}
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* 채팅 목록 시트 (Menu 활성화 시 영어 입력 문제로 Menu 바깥에 위치) */}
      <ChatListSheet
        open={isChatListOpen}
        onOpenChange={setIsChatListOpen}
        recentlyAiChats={recentlyAiChats}
        changeActiveAiChat={changeActiveAiChat}
      />
      {/* 새 채팅 세션 버튼 */}
      <Button
        variant="secondary"
        className="flex shrink-0 items-center gap-2"
        disabled={isStreaming}
        onClick={() => changeActiveAiChat(null)}
      >
        <FiPlusCircle />
        {t.sideBar.ai.newChatShortly}
      </Button>
    </div>
  );
}
