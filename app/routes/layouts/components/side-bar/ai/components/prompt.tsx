import { useEffect, useRef, useState } from 'react';
import { LuInfo } from 'react-icons/lu';

import Send from '~/components/svg/send.svg?react';
import { Button } from '~/components/ui/button';
// import { Label } from '~/components/ui/label';
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardTrigger,
} from '~/components/ui/preview-card';
import { Separator } from '~/components/ui/separator';
// import { Switch } from '~/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import type { ClientAiChat } from '~/hooks/use-ai/types/ai';
import { useClickAway } from '~/hooks/use-click-away';
import { useDesktopQuery, useMobileQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

interface Props {
  activeChat?: ClientAiChat;
  isStreaming: boolean;
  onModeChange: (chatId: string, mode: string) => void;
  submit: (content: string, mode: string, activeAiChat?: string) => void;
}

export default function Prompt({
  activeChat,
  isStreaming,
  submit /* , onModeChange */,
}: Props) {
  const { t } = useRootLoaderData();
  const formRef = useRef<HTMLFormElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !textAreaRef.current?.value.trim());

  // * textarea 높이 자동 조절
  const adjustHeight = () => {
    const textarea = textAreaRef.current;
    if (textarea) {
      textAreaRef.current.style.height = 'auto';
      const scrollHeight = textAreaRef.current.scrollHeight;
      const maxHeight = 120;
      if (scrollHeight > maxHeight) {
        textAreaRef.current.style.height = `${maxHeight}px`;
        textAreaRef.current.style.overflowY = 'auto';
      } else {
        textAreaRef.current.style.height = `${scrollHeight}px`;
        textAreaRef.current.style.overflowY = 'hidden';
      }
    }
  };

  // * 마운트시 포커스 및 높이 조절
  const isDesktop = useDesktopQuery();
  useEffect(() => {
    if (isDesktop) {
      textAreaRef.current?.focus();
    }
    adjustHeight();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // * 텍스트 변경 시 높이 조절과 빈 값 체크
  const handleInput = () => {
    if (textAreaRef.current) {
      setIsEmpty(textAreaRef.current.value.trim() === '');
    }
    adjustHeight();
  };

  // * 챗 모드
  const [mode, setMode] = useState<ClientAiChat['mode']>(
    () => activeChat?.mode || 'agent',
  );
  useEffect(() => {
    if (activeChat) {
      setMode(activeChat.mode);
    } else {
      setMode('agent');
    }
  }, [activeChat]);
  // const toggleModeChange = () => {
  //   if (activeChat) {
  //     onModeChange(activeChat.id, mode === 'chat' ? 'agent' : 'chat');
  //   }
  //   setMode((prev) => (prev === 'chat' ? 'agent' : 'chat'));
  // };

  const isMobile = useMobileQuery();

  // * 폼 제출 핸들러
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textAreaRef.current || isStreaming) return;
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('prompt-text') as string).trim();
    if (!text) return;
    submit(text, mode, activeChat?.id);
    textAreaRef.current.value = '';
    setIsEmpty(true);
    adjustHeight();
    // 모바일의 경우 블러 처리
    if (isMobile) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * 키보드 이벤트 핸들러
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // IME 조합 중이면 이벤트 무시
    if (isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    } else if (e.key === 'Escape') {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * form 클릭 시 포커스와 블러
  const handleClick = () => {
    textAreaRef.current?.focus();
  };
  useClickAway<HTMLFormElement>(formRef, () => {
    if (isFocused) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  });

  return (
    <form
      ref={formRef}
      role="presentation"
      onSubmit={handleSubmit}
      className={cn(
        'relative h-auto w-full rounded-md border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
        { 'border-ring ring-[4px] ring-ring/40': isFocused },
        'shadow-[0_-1px_5px_var(--border)]',
      )}
      onClick={handleClick}
    >
      <textarea
        name="prompt-text"
        ref={textAreaRef}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onCompositionStart={() => setIsComposing(true)}
        onCompositionEnd={() => setIsComposing(false)}
        onFocus={() => setIsFocused(true)}
        className="min-h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-sm"
        placeholder={t.sideBar.ai.promptPlaceholder}
      />
      <div className="flex items-center justify-between">
        <div className="relative flex items-center">
          {/* Chat/Agent 모드 스위치 */}
          {/* ? 에이전트 모드 고정으로 사용 */}
          {/* <Label className="text-xs text-muted-foreground">
            <Switch checked={mode === 'agent'} onCheckedChange={toggleModeChange} />
            {mode === 'chat' ? t.words.chat : t.words.agent}
          </Label> */}

          {/* 모델 정보 */}
          <PreviewCard delay={300}>
            <PreviewCardTrigger className="absolute left-0 flex items-center gap-1 text-[11px] whitespace-nowrap text-muted-foreground">
              {t.words.model}
              <LuInfo className="h-2.5 w-2.5" />
            </PreviewCardTrigger>
            <PreviewCardContent className="w-68">
              <p className="text-xs text-muted-foreground/80">{t.sideBar.ai.modelDesc}</p>
              <Separator className="my-2" />
              <ul className="text-sm text-muted-foreground">
                <li>gemini-2.5-flash</li>
                <li>gemini-2.0-flash</li>
              </ul>
            </PreviewCardContent>
          </PreviewCard>
        </div>
        {/* 프롬프트 전송 버튼 */}
        <div>
          <Tooltip delay={300}>
            <TooltipTrigger
              render={(props) => (
                <Button
                  variant="secondary"
                  type="submit"
                  size="sm"
                  className="!h-8 !w-8 self-end p-0"
                  disabled={isStreaming || isEmpty}
                  {...props}
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            />
            <TooltipContent>{t.sideBar.ai.sendMessage}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </form>
  );
}
