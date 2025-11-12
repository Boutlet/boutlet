import { XIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FiSearch } from 'react-icons/fi';

import { Network } from '~/common/network';
import VerticalTicker from '~/components/motion/vertical-ticker';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import useQueries from '~/hooks/use-queries';
import { useRecentSearches } from '~/hooks/use-recent-search';
import { cn, truncateString } from '~/lib/utils';

import useExplorerLoaderData from '../hooks/use-explorer-loader-data';
import SearchTickerItem from './search-ticker-item';

interface Props {
  searches: ReturnType<typeof useRecentSearches>;
  onSubmit: (keyword?: string) => void;
}

export default function ExplorerSearch({ searches, onSubmit }: Props) {
  const { t } = useExplorerLoaderData();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !inputRef.current?.value.trim());

  // * 폼 제출 핸들러
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputRef.current) return;
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('search-text') as string).trim();
    if (!text) return;
    onSubmit(text);
    inputRef.current?.blur();
    setIsFocused(false);
  };

  // * 입력 핸들러
  const handleInput = () => {
    if (inputRef.current) {
      setIsEmpty(inputRef.current.value.trim() === '');
    }
  };

  // * 최근 검색어 훅
  const isOpen = isFocused && searches.queries.length > 0 && isEmpty;

  const directedSearch = (keyword: string) => {
    inputRef.current.value = keyword;
    setIsEmpty(false);
    onSubmit(keyword);
    inputRef.current?.blur();
    setIsFocused(false);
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

  // * 초기화
  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
      setIsEmpty(true);
      inputRef.current.focus();
    }
  };

  const [queries] = useQueries<{ keyword?: string }>();
  useEffect(() => {
    if (queries.keyword && inputRef.current) {
      inputRef.current.value = queries.keyword;
      setIsEmpty(false);
    }
  }, [queries.keyword]);

  // * 티커 아이템
  const tickerItems = useMemo(() => {
    return [Network.BITCOIN, Network.ETHEREUM, Network.BASE].map((network) => (
      <SearchTickerItem key={network} network={network} />
    ));
  }, []);

  return (
    <div className="@container relative space-y-3.5">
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
        autoComplete="off"
      >
        <input
          name="search-text"
          ref={inputRef}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onFocus={() => setIsFocused(true)}
          className={cn(
            'min-h-9 w-full resize-none text-base transition-[padding] duration-75 outline-none placeholder:text-muted-foreground md:text-lg',
            {
              'pr-11': inputRef.current?.value,
            },
          )}
          placeholder={t.explorer.searchPlaceholder}
        />
        {inputRef.current?.value && (
          <Button
            variant="ghost"
            size="icon-sm-fit"
            className="absolute top-1/2 right-14 shrink-0 -translate-y-1/2"
            onClick={handleClear}
          >
            <XIcon className="size-4" />
          </Button>
        )}
        <div>
          <Tooltip delay={300}>
            <TooltipTrigger
              render={(props) => (
                <Button
                  variant="secondary"
                  type="submit"
                  size="sm"
                  className="!h-9 !w-9 self-end p-0"
                  disabled={isEmpty}
                  {...props}
                >
                  <FiSearch className="h-4 w-4" />
                </Button>
              )}
            />
            <TooltipContent>{t.words.search}</TooltipContent>
          </Tooltip>
        </div>
      </form>
      <div className="absolute top-29 left-0 z-50 w-full">
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div
              key="pop"
              tabIndex={-1}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.12, ease: 'easeOut' }}
              style={{ transformOrigin: 'top' }}
              className="w-full rounded-md border bg-popover p-4 shadow-lg"
            >
              <div>
                <RecentSearches searches={searches} directedSearch={directedSearch} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

interface RecentSearchesProps {
  searches: ReturnType<typeof useRecentSearches>;
  directedSearch: (keyword: string) => void;
}

const RecentSearches = ({ searches, directedSearch }: RecentSearchesProps) => {
  const { t } = useExplorerLoaderData();

  return (
    <div className="space-y-2">
      <h4 className="ml-6 text-sm text-foreground/70">{t.words.recentSearches}</h4>
      <ul className="rounded-xl bg-muted/30 p-2">
        {searches.queries.slice(0, 6).map((query, i) => (
          <li key={i} className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              className="grow-1 justify-start"
              onClick={() => directedSearch(query)}
            >
              <p className="font-medium text-foreground/90">
                {query.length > 32 ? truncateString(query, 32) : query}
              </p>
            </Button>
            <Button
              variant="ghost"
              size="icon-xs-fit"
              className="mr-1"
              onClick={() => searches.remove(query)}
            >
              <XIcon className="size-3 text-foreground/60" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
};
