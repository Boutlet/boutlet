import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { useUiTranslation } from '~/lib/i18n';

export function MarketSearch({
  keyword,
  onSearch,
}: {
  keyword: string;
  onSearch: (value: string) => void;
}) {
  const ui = useUiTranslation();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [search, setSearch] = useState({
    value: keyword,
    keyword,
    locationKey: location.key,
    resetVersion: 0,
    requests: [] as string[],
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composing = useRef(false);
  const lastRequested = useRef(keyword);
  const lastResetVersion = useRef(0);
  const onSearchRef = useRef(onSearch);

  // A completed search acknowledges its request without replacing newer typing.
  // History navigation and external keyword changes instead restore the URL value.
  if (search.keyword !== keyword || search.locationKey !== location.key) {
    const acknowledgement = search.requests.lastIndexOf(keyword);
    const restore =
      (navigationType === 'POP' && search.locationKey !== location.key) ||
      (search.keyword !== keyword && acknowledgement === -1);
    setSearch({
      value: restore ? keyword : search.value,
      keyword,
      locationKey: location.key,
      resetVersion: search.resetVersion + Number(restore),
      requests: restore
        ? []
        : acknowledgement === -1
          ? search.requests
          : search.requests.slice(acknowledgement + 1),
    });
  }

  const cancelPending = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    if (lastResetVersion.current === search.resetVersion) return;
    lastResetVersion.current = search.resetVersion;
    lastRequested.current = keyword;
    composing.current = false;
    cancelPending();
  }, [cancelPending, keyword, search.resetVersion]);

  useEffect(() => {
    // Cancel before a history loader completes, so a draft cannot undo Back.
    window.addEventListener('popstate', cancelPending);
    return () => {
      window.removeEventListener('popstate', cancelPending);
      cancelPending();
    };
  }, [cancelPending]);

  const submit = (value: string) => {
    cancelPending();
    const next = value.trim();
    if (next === lastRequested.current) return;
    lastRequested.current = next;
    setSearch((current) => ({ ...current, requests: [...current.requests, next] }));
    onSearchRef.current(next);
  };
  const schedule = (value: string) => {
    cancelPending();
    timer.current = setTimeout(() => submit(value), 300);
  };

  return (
    <form
      role="search"
      onSubmit={(event) => event.preventDefault()}
      className="relative min-w-0 flex-1 @min-[840px]:w-64"
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        controlSize="sm"
        ref={inputRef}
        value={search.value}
        onChange={(event) => {
          const value = event.currentTarget.value;
          setSearch((current) => ({ ...current, value }));
          if (!composing.current) schedule(value);
        }}
        onCompositionStart={() => {
          composing.current = true;
          cancelPending();
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          const value = event.currentTarget.value;
          setSearch((current) => ({ ...current, value }));
          schedule(value);
        }}
        maxLength={100}
        placeholder={ui('markets.searchPlaceholder')}
        aria-label={ui('markets.searchPlaceholder')}
        className="pr-8 pl-9"
      />
      {search.value && (
        <Button
          type="button"
          size="sm"
          iconOnly
          appearance="ghost"
          className="absolute inset-y-0 right-1 my-auto size-6"
          aria-label={ui('markets.clearSearch')}
          onClick={() => {
            composing.current = false;
            setSearch((current) => ({ ...current, value: '' }));
            submit('');
            inputRef.current?.focus();
          }}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      )}
    </form>
  );
}
