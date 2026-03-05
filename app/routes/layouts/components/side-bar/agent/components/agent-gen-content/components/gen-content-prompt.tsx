import { useEffect, useRef, useState } from 'react';

import Send from '~/components/svg/send.svg?react';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useDesktopQuery, useMobileQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';
// import { useAgentStore } from '~/stores/use-agent-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import { TMP_GEN_CONTENT_TOOL } from '../../../data/tmp-agents';
import GenContentSelect from './gen-content-select';

interface Props {
  isStreaming: boolean;
  submit: (content: string, style: string, size: string) => void;
}

export default function GenContentPrompt({ isStreaming, submit }: Props) {
  const { t, user } = useRootLoaderData();
  // const store = useAgentStore();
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

  const isMobile = useMobileQuery();
  const { handleLoginOpenChange } = useSideBarStore();

  // * 폼 제출 핸들러
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!textAreaRef.current || isStreaming) return;
    if (!user) return handleLoginOpenChange(true);
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('prompt-text') as string).trim();
    const style = (formData.get('style') as string).trim();
    const size = (formData.get('size') as string).trim();
    if (!text || !style || !size) return;
    submit(text, style, size);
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
        { 'border-ring ring-4 ring-ring/40': isFocused },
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
      />
      <div className="flex items-end justify-between">
        <div className="relative flex items-center gap-1.5">
          {/* 스타일 정보 */}
          <Label className="flex flex-col items-start gap-0.5 text-xs">
            <span className="text-muted-foreground">스타일</span>
            <GenContentSelect name="style" sizes={TMP_GEN_CONTENT_TOOL.allowedStyles} />
          </Label>

          {/* 사이즈 정보 */}
          <Label className="flex flex-col items-start gap-0.5 text-xs">
            <span className="text-muted-foreground">사이즈</span>
            <GenContentSelect name="size" sizes={TMP_GEN_CONTENT_TOOL.allowedSizes} />
          </Label>
        </div>
        {/* 프롬프트 전송 버튼 */}
        <div>
          <Tooltip>
            <TooltipTrigger
              delay={300}
              render={(props) => (
                <Button
                  variant="secondary"
                  type="submit"
                  size="sm"
                  className="h-8! w-8! self-end p-0"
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
