import { Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Form } from 'react-router';

import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { EXPLORE_QUERY_MAX_LENGTH } from '~/lib/explore/explore-filters';
import type { HomeFeedSort } from '~/lib/posts/home-posts.types';

export function ExploreSearchForm({
  query,
  sort,
  loading,
}: {
  query: string;
  sort: HomeFeedSort;
  loading: boolean;
}) {
  const [value, setValue] = useState(query);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <Form
      method="get"
      action="/explore"
      role="search"
      className="flex items-center gap-2 rounded-2xl border border-border bg-surface-raised p-2 pl-4 focus-within:border-brand-border focus-within:ring-2 focus-within:ring-brand-ring sm:gap-3 sm:p-3 sm:pl-5"
    >
      <Search
        aria-hidden="true"
        className="size-5 shrink-0 text-brand-text"
        strokeWidth={1.75}
      />
      {sort === 'latest' && <input type="hidden" name="sort" value={sort} />}
      <Input
        ref={inputRef}
        name="q"
        type="search"
        aria-label="포스트 검색"
        placeholder="이슈·주제·포스트 검색"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        maxLength={EXPLORE_QUERY_MAX_LENGTH}
        autoComplete="off"
        className="h-11 min-w-0 flex-1 rounded-none border-0 bg-transparent px-1 font-normal shadow-none hover:border-transparent focus:border-transparent focus-visible:ring-0 sm:text-base [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value.length > 0 && (
        <Button
          type="button"
          appearance="ghost"
          tone="neutral"
          size="sm"
          iconOnly
          aria-label="검색어 지우기"
          className="shrink-0 text-muted-foreground"
          onClick={() => {
            setValue('');
            inputRef.current?.focus();
          }}
        >
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </Button>
      )}
      <Button
        type="submit"
        appearance="soft"
        tone="brand"
        className="h-11 shrink-0 px-4 sm:px-5"
        loading={loading}
      >
        검색
      </Button>
    </Form>
  );
}
