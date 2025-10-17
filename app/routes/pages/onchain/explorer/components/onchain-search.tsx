import { useEffect, useMemo, useRef, useState } from 'react';

import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import Send from '~/components/svg/send.svg?react';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery, useMobileQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn } from '~/lib/utils';

export default function OnchainSearch() {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !inputRef.current?.value.trim());

  // * 마운트시 포커스
  const isDesktop = useDesktopQuery();
  useEffect(() => {
    if (isDesktop) {
      inputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMobile = useMobileQuery();

  // * 폼 제출 핸들러
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputRef.current) return;
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('search-text') as string).trim();
    if (!text) return;
    // TODO: 검색 로직
    inputRef.current.value = '';
    setIsEmpty(true);
    // 모바일의 경우 블러 처리
    if (isMobile) {
      inputRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * 키보드 이벤트 핸들러
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // IME 조합 중이면 이벤트 무시
    if (isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    } else if (e.key === 'Escape') {
      inputRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * form 클릭 시 포커스와 블러
  const handleClick = () => {
    inputRef.current?.focus();
  };
  useClickAway<HTMLFormElement>(formRef, () => {
    if (isFocused) {
      inputRef.current?.blur();
      setIsFocused(false);
    }
  });

  // * placeholder 애니메이션
  const placeholders = useMemo(() => {
    return t.sideBar.ai.promptPlaceholder;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);
  const [index, setIndex] = useState(0);
  const [show, setShow] = useState(true);
  const HOLD_MS = 4000; // 각 placeholder가 화면에 머무는 시간
  const GAP_MS = 600; // 사라졌다가 다시 나타나기까지의 공백 시간
  useEffect(() => {
    const t1 = setTimeout(() => {
      setShow(false);
    }, HOLD_MS);
    const t2 = setTimeout(() => {
      setIndex((i) => (i + 1) % placeholders.length);
      setShow(true);
    }, HOLD_MS + GAP_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [index, placeholders]);

  return (
    <section className="flex h-40 w-full items-center justify-center">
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
        {/* 애니메이션 되는 placeholder */}
        <div className="pointer-events-none absolute top-5.5 left-3.5 -translate-y-1/2 overflow-hidden text-muted-foreground">
          {isEmpty && (
            <BlurFadeIn>
              {show && (
                <BlurFadeInContent
                  key={index}
                  filterDuration={0.27}
                  opacityDuration={0.19}
                  exitEffect
                >
                  <span className="text-base md:text-sm">{placeholders[index]}</span>
                </BlurFadeInContent>
              )}
            </BlurFadeIn>
          )}
        </div>
        <input
          name="prompt-text"
          ref={inputRef}
          // onInput={handleInput}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onFocus={() => setIsFocused(true)}
          className="min-h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        <div className="flex items-center justify-between">
          <div className="relative flex items-center">
            {/* Chat/Agent 모드 스위치 */}
            {/* ? 에이전트 모드 고정으로 사용 */}
            {/* <Label className="text-xs text-muted-foreground">
                  <Switch checked={mode === 'agent'} onCheckedChange={toggleModeChange} />
                  {mode === 'chat' ? t.words.chat : t.words.agent}
                </Label> */}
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
                    disabled={isEmpty}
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
    </section>
  );
}
