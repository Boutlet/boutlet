import type { JsonValue } from '@prisma/client/runtime/client';
import { memo, useEffect, useRef, useState } from 'react';

import { Language } from '~/common/config';
import JumpingText from '~/components/motion/jumping-text';
import LoadingDotsPulse from '~/components/motion/loading-dots-pulse';
import { ScrollArea } from '~/components/ui/scroll-area';
import useAi from '~/hooks/use-ai/use-ai';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useTranslate } from '~/hooks/use-translate/use-translate';
import { cn } from '~/lib/utils';

import AnswerRenderer from './components/answer-renderer';
import ChatHeader from './components/chat-header';
import Feedbacks from './components/feedbacks';
import MessagesSkeleton from './components/messages-skeleton';
import Prompt from './components/prompt';
import ThoughtsDetailsSheet from './components/thoughts-details-sheet';
import ThoughtsPreview from './components/thoughts-preview';

interface Props {
  ai: ReturnType<typeof useAi>;
}

export default memo(function Ai({ ai }: Props) {
  const { t } = useRootLoaderData();
  const {
    recentlyAiChats,
    activeAiChat,
    changeActiveAiChat,
    isAiChatLoading,
    isAiMessageListLoading,
    thoughts,
    aiMessages,
    changeAiMode,
    handleFeedback,
    error,
    submit,
    isStreaming,
  } = ai;

  // * AI 생각 번역
  const [language] = useLanguage();
  const [translatedThoughts] = useTranslate(
    thoughts.join('') ?? '',
    language !== Language.EN && language,
  );

  // * AI 생각 상세보기 시트
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsModels, setDetailsModels] = useState<JsonValue>([]);
  const handleDetailsOpen = (models: JsonValue) => {
    setDetailsModels(models);
    setDetailsOpen(true);
  };

  // * 스크롤 위치 최하단으로
  // const prevMessagesLength = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [aiMessages]);

  // * 답변 로딩 중
  const isAnswerLoading =
    !error &&
    aiMessages[aiMessages.length - 1]?.role === 'model' &&
    aiMessages[aiMessages.length - 1]?.text === '';

  // ? Debug
  useEffect(() => {
    // console.log('translatedThoughts', translatedThoughts);
  }, [translatedThoughts]);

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
        {/* 챗 해더 */}
        {((recentlyAiChats.length > 0 && recentlyAiChats[0].lastAnsweredAt) ||
          recentlyAiChats.length > 1) && (
          <ChatHeader
            activeAiChat={activeAiChat}
            recentlyAiChats={recentlyAiChats}
            changeActiveAiChat={changeActiveAiChat}
            isAiChatLoading={isAiChatLoading || isAiMessageListLoading}
            isStreaming={isStreaming}
            className={cn('transition-[border-bottom] duration-75', {
              'border-b': scrolled,
            })}
          />
        )}
        <div className="px-7 pt-4 pb-8">
          {/* 메세지 로딩 스켈레톤 */}
          {activeAiChat !== null && aiMessages.length === 0 && <MessagesSkeleton />}
          {/* 메세지 */}
          {aiMessages.map((message, i) =>
            message.role === 'user' ? (
              <div key={i} className="my-6 flex justify-end">
                <p className="w-fit rounded-2xl bg-muted px-5 py-3 text-sm text-accent-foreground">
                  {message.text}
                </p>
              </div>
            ) : (
              <div key={i} className="space-y-3.5">
                <AnswerRenderer
                  message={message}
                  activeAiChat={activeAiChat}
                  submit={submit}
                />
                {message.completedAt && (
                  <Feedbacks
                    message={message}
                    isDetailsOpen={detailsOpen}
                    onDetailsOpen={handleDetailsOpen}
                    onFeedback={handleFeedback}
                  />
                )}
                {i === aiMessages.length - 1 &&
                  !message.completedAt &&
                  !isAnswerLoading && <div className="h-9" />}
              </div>
            ),
          )}
          {/* 답변 로딩 중 */}
          {isAnswerLoading && (
            <ThoughtsPreview
              open={Boolean(translatedThoughts)}
              thoughts={translatedThoughts}
              sideOffset={24}
            >
              <div className="mb-6 inline-flex justify-start rounded-full border p-4">
                <LoadingDotsPulse size="sm" />
              </div>
            </ThoughtsPreview>
          )}
          {/* 에러 */}
          {error && !isAiChatLoading && !isAiMessageListLoading && !isStreaming && (
            <p className="mt-4 rounded-2xl bg-destructive/10 px-5 py-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {/* 메세지 없음 시작 안내 */}
          {!activeAiChat && !isAnswerLoading && aiMessages.length === 0 && (
            <JumpingText
              text={t.sideBar.ai.chatWithAi}
              jumpHeight={6}
              repeatDelay={0.35}
              className="text-normal w-full truncate pt-10 text-center tracking-wider text-accent-foreground/65"
            />
          )}
        </div>
      </ScrollArea>

      {/* 프롬프트 */}
      <div className="p-4 pt-0">
        <Prompt
          activeChat={activeAiChat}
          isStreaming={isStreaming}
          onModeChange={changeAiMode}
          submit={submit}
        />
      </div>

      {/* 생각 상세보기 시트 */}
      <ThoughtsDetailsSheet
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        models={detailsModels}
      />
    </div>
  );
});
