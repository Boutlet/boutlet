/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { XIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '~/components/ui/button';
import { Link } from '~/components/ui/link';
import SearchInput from '~/components/ui/search-input';
import { Skeleton } from '~/components/ui/skeleton';
import { useClickAway } from '~/hooks/use-click-away';
import { useDebounce } from '~/hooks/use-debounce';
import { useRecentSearches } from '~/hooks/use-recent-search';
import {
  type BitcoinOnchainSearchResult,
  searchBitcoin,
} from '~/lib/bitcoin/bitcoin-search';
import { cn, truncateString } from '~/lib/utils';

import useBlockchainLoaderData from '../../hooks/use-blockchain-loader-data';

interface Props {
  className?: string;
}

export default function BitcoinSearch({ className }: Props) {
  const { t } = useBlockchainLoaderData();
  const [text, setText] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<BitcoinOnchainSearchResult>(null);
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  useClickAway<HTMLDivElement>(wrapperRef, () => {
    if (isFocused) {
      wrapperRef.current?.blur();
      setIsFocused(false);
    }
  });
  const handleFocus = () => {
    setIsFocused(true);
  };
  const handleBlur: React.FocusEventHandler<HTMLInputElement> = (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && wrapperRef.current?.contains(next)) return;
    setIsFocused(false);
  };
  const close = () => {
    setIsFocused(false);
  };

  // * 비트코인 검색
  const searches = useRecentSearches({
    scope: 'blockchains/explorer/bitcoin',
    maxItems: 24,
    normalizer: (s) => s.trim(),
  });
  const search = async (keyword: string) => {
    if (!keyword || keyword.trim().length === 0) {
      setResults(null);
      return;
    }
    setResults(null);
    setIsSearching(true);
    try {
      const result = await searchBitcoin(keyword);
      if (result.type && result.type !== 'unknown') {
        searches.add(keyword);
      }
      setResults(result);
    } catch (e) {
      console.error('Error searching Bitcoin onchain data:', e);
      setResults(null);
    } finally {
      setIsSearching(false);
    }
  };
  const isDirectedSearch = useRef(false);
  const directedSearch = (keyword: string) => {
    isDirectedSearch.current = true;
    search(keyword);
    setText(keyword);
  };
  const debounced = useDebounce(text, 1000);
  useEffect(() => {
    if (isDirectedSearch.current) {
      isDirectedSearch.current = false;
      return;
    }
    search(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const isOpen =
    isFocused &&
    ((searches.queries.length > 0 && text.trim().length === 0) || isSearching || results);

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <SearchInput
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={handleFocus}
        onBlur={handleBlur}
        placeholder={t.explorer.searchPlaceholder}
        className={className}
      />
      <div className="absolute top-11 left-0 w-full">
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
                {isSearching && <Searching />}
                {searches.queries.length > 0 && text.trim().length === 0 ? (
                  <RecentSearches searches={searches} directedSearch={directedSearch} />
                ) : results ? (
                  <SearchResults results={results} onClose={close} />
                ) : null}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const Searching = () => {
  const { t } = useBlockchainLoaderData();

  return (
    <div className="space-y-4">
      <h4 className="ml-6 text-sm text-muted-foreground">{t.words.searching}</h4>
      <div className="space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
};

interface RecentSearchesProps {
  searches: ReturnType<typeof useRecentSearches>;
  directedSearch: (keyword: string) => void;
}

const RecentSearches = ({ searches, directedSearch }: RecentSearchesProps) => {
  const { t } = useBlockchainLoaderData();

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
                {query.length > 32 ? truncateString(query, 16) : query}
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

interface SearchResultsProps {
  results: BitcoinOnchainSearchResult;
  onClose: () => void;
}

const SearchResults = ({ results, onClose }: SearchResultsProps) => {
  const { t } = useBlockchainLoaderData();
  const titleWorkKey = useMemo(() => {
    switch (results.type) {
      case 'block':
      case 'height':
        return 'block';
      case 'tx':
        return 'transaction';
      case 'address':
        return 'address';
      case 'unknown':
      default:
        return null;
    }
  }, [results]);

  const ResultDetails = useMemo(() => {
    switch (results.type) {
      case 'block':
        return (
          <Link
            to={{
              pathname: `/blockchains/explorer/bitcoin/blocks/${results.block.height}`,
            }}
            onClick={onClose}
          >
            <Button
              variant="ghost"
              className="h-auto w-full grow-1 cursor-pointer justify-start py-1"
            >
              <p className="text-left text-base break-all whitespace-normal text-bitcoin dark:text-bitcoin/90">
                {results.block.id}
              </p>
            </Button>
          </Link>
        );
      case 'height':
        return (
          <Link
            to={{
              pathname: `/blockchains/explorer/bitcoin/blocks/${results.block.height}`,
            }}
            onClick={onClose}
          >
            <Button
              variant="ghost"
              className="h-auto w-full grow-1 cursor-pointer justify-start py-1"
            >
              <p className="text-left text-base break-all whitespace-normal text-bitcoin dark:text-bitcoin/90">
                {results.block.height}
              </p>
            </Button>
          </Link>
        );
      case 'tx':
        return (
          <Link
            to={{
              pathname: `/blockchains/explorer/bitcoin/txs/${results.tx.txid}`,
            }}
            onClick={onClose}
          >
            <Button
              variant="ghost"
              className="h-auto w-full grow-1 cursor-pointer justify-start py-1"
            >
              <p className="text-left text-base break-all whitespace-normal text-bitcoin dark:text-bitcoin/90">
                {results.tx.txid}
              </p>
            </Button>
          </Link>
        );
      case 'address':
        return (
          <Link
            to={{
              pathname: `/blockchains/explorer/bitcoin/addresses/${results.address.address}`,
            }}
            onClick={onClose}
          >
            <Button
              variant="ghost"
              className="h-auto w-full grow-1 cursor-pointer justify-start py-1"
            >
              <p className="text-left text-base break-all whitespace-normal text-bitcoin dark:text-bitcoin/90">
                {results.address.address}
              </p>
            </Button>
          </Link>
        );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results]);

  return (
    <div className="space-y-2">
      {!titleWorkKey && (
        <p className="flex items-center justify-center p-4 text-sm text-muted-foreground">
          {t.header.global.noResults}
        </p>
      )}
      {titleWorkKey && ResultDetails && (
        <>
          <h4 className="ml-6 text-sm text-foreground/70">
            {t.blockchains[titleWorkKey]}
          </h4>
          <div className="space-y-2 rounded-xl bg-accent/50 p-2">{ResultDetails}</div>
        </>
      )}
    </div>
  );
};
