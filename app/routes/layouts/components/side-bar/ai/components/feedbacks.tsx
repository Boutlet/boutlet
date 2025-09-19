import type { JsonValue } from '@prisma/client/runtime/library';
import { useCallback, useEffect, useState } from 'react';
import { LuMessageCircleMore } from 'react-icons/lu';
import translate from 'translate';

import { Language } from '~/common/config';
import { AnimateIcon } from '~/components/animate-ui/icons/icon';
import { MessageCircleMore } from '~/components/animate-ui/icons/message-circle-more';
import CopyCheck from '~/components/motion/icons/copy-check';
import ThumbsDown from '~/components/motion/icons/thumbs-down';
import ThumbsUp from '~/components/motion/icons/thumbs-up';
import { Button } from '~/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import type { ClientAiMessage } from '~/hooks/use-ai/types/ai';
import useClipboard from '~/hooks/use-clipboard';
import { useLanguage } from '~/hooks/use-language';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

import ThoughtsPreview from './thoughts-preview';

interface Thoughts {
  phase: string;
  model: string;
  text: string;
  answer: string;
}

interface Props {
  message: ClientAiMessage;
  isDetailsOpen: boolean;
  onDetailsOpen: (models: JsonValue) => void;
  onFeedback: (messageId: string, feedback: string) => void;
}

export default function Feedbacks({
  message,
  isDetailsOpen,
  onDetailsOpen,
  onFeedback,
}: Props) {
  const { t } = useRootLoaderData();
  const [thoughts, setThoughts] = useState<Thoughts[]>(() => {
    if (!message.models) return [];
    const thoughtsList = [];
    for (const model of message.models as any[]) {
      if (!model.thoughts || model.thoughts.length === 0) continue;
      const text = model.thoughts.join('');
      thoughtsList.push({
        phase: model.action,
        model: model.model,
        text,
        answer: model.contents.join(''),
      });
    }
    thoughtsList.reverse(); // 최신 순
    return thoughtsList;
  });
  const [language] = useLanguage();

  const handleTranslate = useCallback(async (models: JsonValue, language: Language) => {
    if (!models) return [];
    const thoughtsList = [];
    for (const model of models as any[]) {
      if (!model.thoughts || model.thoughts.length === 0) continue;
      const text = await translate(
        model.thoughts.join(''),
        language !== Language.EN ? language : undefined,
      );
      thoughtsList.push({
        phase: model.action,
        model: model.model,
        text,
        answer: model.contents.join(''),
      });
    }
    setThoughts(thoughtsList.reverse()); // 최신 순
  }, []);

  useEffect(() => {
    handleTranslate(message.models, language);
  }, [message.models, language, handleTranslate]);

  // * 복사
  const { copy, isCopied } = useClipboard(1500);

  // * 의견 피드백
  const [feedback, setFeedback] = useState<string | null>(message.feedback ?? null);
  const handleFeedback = (messageId: string, feedback: string | null) => {
    // 낙관적 업데이트 이후 디바운스 fetch
    setFeedback(feedback);
    onFeedback(messageId, feedback);
  };

  // ? Debug
  useEffect(() => {
    // console.log('feedback', feedback);
  }, [feedback]);

  return (
    <div className="flex gap-2">
      {/* AI 생각 버튼 */}
      {thoughts && thoughts.length > 0 && (
        <div>
          {!isDetailsOpen ? (
            <ThoughtsPreview
              phase={thoughts[0]?.phase}
              thoughts={thoughts[0]?.text}
              delay={200}
              lineClamp={5}
            >
              <AnimateIcon animateOnHover loop={true} animation="pulse">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="hover:bg-muted/90"
                  onClick={() => onDetailsOpen(message.models)}
                >
                  <MessageCircleMore />
                </Button>
              </AnimateIcon>
            </ThoughtsPreview>
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onDetailsOpen(message.models)}
            >
              <LuMessageCircleMore />
            </Button>
          )}
        </div>
      )}

      <TooltipProvider delay={200}>
        {/* 복사 버튼 */}
        {message.type === 'text' && (
          <Tooltip>
            <TooltipTrigger
              onClick={() => copy(message.text || '')}
              render={(props) => (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="hover:bg-muted/90"
                  {...props}
                >
                  <CopyCheck className="" isCopied={isCopied} />
                </Button>
              )}
            />
            <TooltipContent>{t.sideBar.ai.copyAnswer}</TooltipContent>
          </Tooltip>
        )}

        {/* 긍정적 평가 버튼 */}
        <Tooltip>
          <TooltipTrigger
            onClick={() =>
              handleFeedback(message.id, feedback === 'positive' ? null : 'positive')
            }
            render={(props) => (
              <Button
                variant="ghost"
                size="icon-sm"
                className={cn(
                  'transition-colors duration-150 ease-in-out hover:bg-muted/90',
                  {
                    'text-positive hover:text-positive': feedback === 'positive',
                  },
                )}
                {...props}
              >
                <ThumbsUp isClicked={feedback === 'positive'} />
              </Button>
            )}
          />
          <TooltipContent>{t.sideBar.ai.positiveFeedback}</TooltipContent>
        </Tooltip>

        {/* 부정적 평가 버튼 */}
        <Tooltip>
          <TooltipTrigger
            onClick={() =>
              handleFeedback(message.id, feedback === 'negative' ? null : 'negative')
            }
            render={(props) => (
              <Button
                variant="ghost"
                size="icon-sm"
                className={cn(
                  'transition-colors duration-150 ease-in-out hover:bg-muted/90',
                  {
                    'text-negative hover:text-negative': feedback === 'negative',
                  },
                )}
                {...props}
              >
                <ThumbsDown isClicked={feedback === 'negative'} />
              </Button>
            )}
          />
          <TooltipContent>{t.sideBar.ai.negativeFeedback}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
