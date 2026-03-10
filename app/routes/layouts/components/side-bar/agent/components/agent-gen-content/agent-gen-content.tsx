/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { HandledError } from '~/common/types/common.types';
import LoadingDotsPulse from '~/components/motion/loading-dots-pulse';
import { Avatar } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import LazyImage from '~/components/ui/lazy-image';
import { ScrollArea } from '~/components/ui/scroll-area';
import { safeFetch } from '~/lib/fetch';
import { cn, formatQuery } from '~/lib/utils';
import { useAgentStore } from '~/stores/use-agent-store';

import AgentPromptHeader from '../agent-prompt-header';
import GenContentPrompt from './components/gen-content-prompt';

export default function AgentGenContent() {
  const store = useAgentStore();
  const [isStreaming, setIsStreaming] = useState(false);
  const [messages, setMessages] = useState<
    { id: string; content: string; type: 'user' | 'assistant' }[]
  >([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenContent, setFullscreenContent] = useState<string | null>(null);

  const fetchPrompt = async (prompt: string, style: string, size: string) => {
    const query = formatQuery({ prompt, style, size });
    const result = await safeFetch<{ imageUrl: string }, HandledError>(
      `/agent-tmp/prompt/gen-content?${query}`,
    );
    if (result.ok === false) {
      return console.error(result.data.error.message);
    }
    return result.data;
  };
  const handleSubmit = async (content: string, style: string, size: string) => {
    setMessages((prevMessages) => [
      ...prevMessages,
      { id: String(prevMessages.length + 1), content, type: 'user' },
    ]);
    setIsStreaming(true);
    const data = await fetchPrompt(content, style, size);
    if (data) {
      setMessages((prevMessages) => [
        ...prevMessages,
        {
          id: String(prevMessages.length + 1),
          content: data.imageUrl,
          type: 'assistant',
        },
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
        className="h-[calc(100dvh-183px)] shrink grow d:h-[calc(100vh-500px)]"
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
                  <div
                    className="mt-1.5 min-h-20 w-full cursor-zoom-in"
                    onClick={() => {
                      setFullscreenContent(message.content);
                      setFullscreen(true);
                    }}
                  >
                    <LazyImage
                      src={message.content}
                      alt="Generated Content"
                      className="w-full rounded-md"
                      loadedClassName="aspect-auto w-auto"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div key={message.id} className="my-6 ml-10 flex justify-end">
                <p className="w-fit rounded-2xl bg-muted px-5 py-3 text-sm text-accent-foreground dark:bg-accent">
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
        <GenContentPrompt isStreaming={isStreaming} submit={handleSubmit} />
      </div>

      {/* 이미지 풀스크린 */}
      <Dialog open={fullscreen} onOpenChange={setFullscreen}>
        <DialogContent className="fixed top-0! left-0! translate-0! border-none! duration-75">
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setFullscreen(false);
                setFullscreenContent(null);
              }
            }}
            className="fixed inset-0 z-100 flex h-dvh w-dvw items-center justify-center bg-black/90"
            onClick={() => {
              setFullscreen(false);
              setFullscreenContent(null);
            }}
          >
            <Button
              className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
              variant="ghost"
              size="icon-lg"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Button>
            <div className="h-full" onClick={(e) => e.stopPropagation()}>
              <LazyImage
                src={fullscreenContent ?? undefined}
                alt="Fullscreen Content"
                className="max-h-screen max-w-screen object-contain"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
