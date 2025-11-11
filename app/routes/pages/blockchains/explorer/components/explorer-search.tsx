import { useEffect, useMemo, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';

import { Network } from '~/common/network';
import VerticalTicker from '~/components/motion/vertical-ticker';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useDesktopQuery, useMobileQuery } from '~/hooks/use-media-query';
import { cn } from '~/lib/utils';

import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import SearchTickerItem from './search-ticker-item';

export default function ExplorerSearch() {
  const { t } = useExplorerLoaderData();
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

  // * 티커 아이템
  const tickerItems = useMemo(() => {
    return [Network.BITCOIN, Network.ETHEREUM, Network.BASE].map((network) => (
      <SearchTickerItem key={network} network={network} />
    ));
  }, []);

  return (
    <div className="@container space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight text-foreground/80 @lg:text-3xl">
          {t.explorer.title}
        </h1>
        <VerticalTicker
          className="h-8 shrink-0 @lg:h-9"
          items={tickerItems}
          intervalMs={2_500}
        />
      </div>
      <form
        ref={formRef}
        role="presentation"
        onSubmit={handleSubmit}
        className={cn(
          'relative flex h-auto w-full rounded-md border bg-input py-2 pr-2 pl-2.5 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none @lg:py-2.5 @lg:pr-2.5 @lg:pl-3.5',
          { 'border-ring ring-[4px] ring-ring/40': isFocused },
        )}
        onClick={handleClick}
      >
        <input
          name="prompt-text"
          ref={inputRef}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onFocus={() => setIsFocused(true)}
          className="min-h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-lg"
          placeholder={
            isMobile ? t.explorer.searchPlaceholder : t.explorer.searchPlaceholderLong
          }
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
