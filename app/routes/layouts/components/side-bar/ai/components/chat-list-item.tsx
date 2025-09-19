import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/button';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import { useLanguage } from '~/hooks/use-language';
import { getTimeAgo } from '~/lib/date';
import { cn } from '~/lib/utils';

interface Props {
  chat: ClientAiChat;
  onClick: (chat: ClientAiChat) => void;
  onRemove: (chat: ClientAiChat) => void;
}

export default function ChatListItem({ chat, onClick, onRemove }: Props) {
  const [language] = useLanguage();
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Button
      variant="outline"
      size="lg"
      className={cn('hover-show-button flex h-14 w-full cursor-pointer gap-5 pr-3 pl-5')}
      onClick={() => onClick(chat)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="shrink-1 grow-1 space-y-0.5 overflow-hidden text-left">
        <p className="truncate text-base font-semibold">{chat.title}</p>
        <p className="text-xs text-muted-foreground">
          {getTimeAgo(chat.lastAnsweredAt, language)}
        </p>
      </div>
      <div
        className={cn('opacity-100 transition-opacity duration-300', {
          'd:opacity-100': isHovered,
          'd:opacity-0': !isHovered,
        })}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          className="cursor-pointer text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(chat);
          }}
        >
          <Trash2 />
        </Button>
      </div>
    </Button>
  );
}
