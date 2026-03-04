import { useEffect, useRef, useState } from 'react';

import { ScrollArea } from '~/components/ui/scroll-area';
import { cn } from '~/lib/utils';

import AgentChatHeader from './agent-chat-header';
import ChatPrompt from './components/chat-prompt';

export default function AgentChat() {
  const [isStreaming, setIsStreaming] = useState(false);
  const handleSubmit = (content: string) => {
    console.log('Submitted content:', content);
    setIsStreaming(true);
    // Simulate an API call or streaming response
    setTimeout(() => {
      setIsStreaming(false);
    }, 2000); // Simulate a 2-second streaming response
  };

  // * 스크롤 위치 최하단으로
  // const prevMessagesLength = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, []);

  return (
    <div className="flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100vh-500px)] shrink grow"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <AgentChatHeader
          className={cn('border-b border-border transition-[border-bottom] duration-75', {
            'border-border': scrolled,
          })}
        />
      </ScrollArea>

      {/* 프롬프트 */}
      <div className="p-4 pt-0">
        <ChatPrompt isStreaming={isStreaming} submit={handleSubmit} />
      </div>
    </div>
  );
}
