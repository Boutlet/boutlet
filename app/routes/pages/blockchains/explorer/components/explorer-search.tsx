import { useEffect, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';

import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
// import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery, useMobileQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

// import ExplorerNetwork from './filters/explorer-network';
import useExplorerLoaderData from '../hooks/use-explorer-loader-data';

export default function ExplorerSearch() {
  const { t } = useExplorerLoaderData();
  // const [language] = useLanguage();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [_, setIsEmpty] = useState(() => !inputRef.current?.value.trim());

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

  return (
    <div className="space-y-3.5">
      <div className="flex gap-3">
        {/* <ExplorerNetwork /> */}
        <h1 className="text-3xl font-medium tracking-tight text-foreground/80">
          {t.explorer.title}
        </h1>
      </div>
      <form
        ref={formRef}
        role="presentation"
        onSubmit={handleSubmit}
        className={cn(
          'relative flex h-auto w-full rounded-md border bg-input px-3.5 py-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
          { 'border-ring ring-[4px] ring-ring/40': isFocused },
          'shadow-[0_-1px_5px_var(--border)]',
        )}
        onClick={handleClick}
      >
        <input
          name="prompt-text"
          ref={inputRef}
          // onInput={handleInput}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onFocus={() => setIsFocused(true)}
          className="min-h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-lg"
          placeholder="tokens / txs / blocks / addresses..."
        />
        <div>
          <Tooltip delay={300}>
            <TooltipTrigger
              render={(props) => (
                <Button
                  variant="secondary"
                  type="submit"
                  size="sm"
                  className="!h-9 !w-9 self-end p-0"
                  // disabled={isEmpty}
                  {...props}
                >
                  <FiSearch className="h-4 w-4" />
                </Button>
              )}
            />
            <TooltipContent>{t.sideBar.ai.sendMessage}</TooltipContent>
          </Tooltip>
        </div>
      </form>
    </div>
  );
}
