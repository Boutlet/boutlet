import { useEffect, useRef, useState } from 'react';

import type { HandledError } from '~/common/types/common.types';
import LoadingDotsPulse from '~/components/motion/loading-dots-pulse';
import { Avatar } from '~/components/ui/avatar';
import { ScrollArea } from '~/components/ui/scroll-area';
import { safeFetch } from '~/lib/fetch';
import { cn, formatQuery } from '~/lib/utils';
import { useAgentStore } from '~/stores/use-agent-store';

import FadeInMarkDown from '../../../ai/components/fade-in-mark-down';
import AgentPromptHeader from '../agent-prompt-header';
import ChatPrompt from './components/chat-prompt';

export default function AgentChat() {
  const store = useAgentStore();
  const [isStreaming, setIsStreaming] = useState(false);
  const [messages, setMessages] = useState<
    { id: string; content: string; type: 'user' | 'assistant' }[]
  >([]);

  const fetchPrompt = async (prompt: string) => {
    const query = formatQuery({ prompt, agentId: store.agent.id });
    const result = await safeFetch<{ message: string }, HandledError>(
      `/agent-tmp/prompt/chat?${query}`,
    );
    if (result.ok === false) {
      return console.error(result.data.error.message);
    }
    return result.data;
  };
  const handleSubmit = async (content: string) => {
    setMessages((prevMessages) => [
      ...prevMessages,
      { id: String(prevMessages.length + 1), content, type: 'user' },
    ]);
    setIsStreaming(true);
    const data = await fetchPrompt(content);
    if (data) {
      setMessages((prevMessages) => [
        ...prevMessages,
        { id: String(prevMessages.length + 1), content: data.message, type: 'assistant' },
      ]);
    }
    setIsStreaming(false);
  };

  // * 스크롤 위치 최하단으로
  // const prevMessagesLength = useRef(0);www
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="@container flex h-full flex-col bg-input text-foreground">
      {/* 메세지 영역 */}
      <ScrollArea
        ref={scrollRef}
        className="h-[calc(100dvh-168px)] shrink grow d:h-[calc(100vh-500px)]"
        onScroll={(e) => {
          if (e.currentTarget.scrollTop > 8 && !scrolled) {
            setScrolled(true);
          } else if (e.currentTarget.scrollTop <= 8 && scrolled) {
            setScrolled(false);
          }
        }}
      >
        <AgentPromptHeader
          tool={store.tool}
          className={cn(
            'border-b border-transparent transition-[border-bottom] duration-75',
            {
              'border-border': scrolled,
            },
          )}
        />
        <div className="space-y-8 px-2 pt-4 pb-8 @lg:px-3 @xl:px-4 @2xl:px-5">
          {/* 메세지 */}
          {messages.map((message) =>
            message.type === 'assistant' ? (
              <div key={message.id} className="mr-6 flex gap-1.75 @lg:mr-7 @xl:mr-8">
                <Avatar
                  src={store.agent.image}
                  fallback={store.agent.name?.substring(0, 2) || 'AI'}
                  className="size-6 shrink-0 rounded-lg @lg:size-7 @xl:size-8"
                />
                <div className="w-full overflow-hidden pb-1">
                  <h3 className="truncate text-[14px] leading-none font-semibold tracking-tight text-foreground/70">
                    <span>{store.agent.name || 'No Name'}</span>
                  </h3>
                  <div className="-mt-4 text-[15px] wrap-break-word">
                    <FadeInMarkDown content={message.content} />
                  </div>
                </div>
              </div>
            ) : (
              <div key={message.id} className="my-6 ml-10 flex justify-end">
                <p className="w-fit rounded-2xl bg-muted px-5 py-3 text-sm text-accent-foreground">
                  {message.content}
                </p>
              </div>
            ),
          )}

          {/* 답변 로딩 중 */}
          {isStreaming && (
            <div className="flex gap-1.75">
              <Avatar
                src={store.agent.image}
                fallback={store.agent.name?.substring(0, 2) || 'AI'}
                className="size-6 shrink-0 rounded-lg @lg:size-7 @xl:size-8"
              />
              <div className="w-full overflow-hidden">
                <h3 className="truncate text-[14px] leading-none font-semibold tracking-tight text-foreground/70">
                  <span>{store.agent.name || 'No Name'}</span>
                </h3>
                <div className="mt-2 ml-0.5 min-h-20 w-full">
                  <div className="inline-flex items-center justify-start rounded-full border px-4.5 py-3.5">
                    <LoadingDotsPulse size="sm" />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* 프롬프트 */}
      <div className="p-4 pt-0">
        <ChatPrompt isStreaming={isStreaming} submit={handleSubmit} />
      </div>
    </div>
  );
}
