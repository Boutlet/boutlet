import { Clock3, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Form, Link, useSubmit } from 'react-router';

import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button, ButtonSpinner } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { EXPLORE_QUERY_MAX_LENGTH } from '~/lib/explore/explore-filters';
import { useExploreRecentSearches } from '~/lib/explore/use-explore-recent-searches';
import { useExploreUserSuggestions } from '~/lib/explore/use-explore-user-suggestions';
import type { HomeFeedSort } from '~/lib/posts/home-posts.types';
import { userProfilePath } from '~/lib/users/user-profile.types';

export function ExploreSearchForm({
  query,
  sort,
  loading,
  viewerId,
}: {
  query: string;
  sort: HomeFeedSort;
  loading: boolean;
  viewerId?: string | null;
}) {
  const [value, setValue] = useState(query);
  const [focused, setFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const compositionRef = useRef(false);
  const panelPointerDown = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const headingId = useId();
  const submit = useSubmit();
  const recent = useExploreRecentSearches(viewerId);
  const hasKeyword = !!value.trim();
  const open = focused && !loading && (hasKeyword || recent.queries.length > 0);
  const suggestions = useExploreUserSuggestions(value, open && !composing, viewerId);
  useEffect(() => {
    if (!focused) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target))
        setFocused(false);
    };
    const release = () => {
      panelPointerDown.current = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', release);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', release);
      panelPointerDown.current = false;
    };
  }, [focused]);

  const searchPosts = (raw: string) => {
    const keyword = raw.trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
    recent.add(keyword);
    setValue(keyword);
    setFocused(false);
    const params = new URLSearchParams();
    if (keyword) params.set('q', keyword);
    if (sort === 'latest') params.set('sort', sort);
    void submit(params, { method: 'get', action: '/explore' });
  };
  const focusResults = () => {
    panelRef.current?.querySelector<HTMLElement>('[data-search-result]')?.focus();
  };
  const moveResultFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[data-search-result]') ?? [],
    );
    const index = rows.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && index === 0) inputRef.current?.focus();
    else
      rows[
        Math.min(
          rows.length - 1,
          Math.max(0, index + (event.key === 'ArrowDown' ? 1 : -1)),
        )
      ]?.focus();
  };
  const restoreInput = () => {
    inputRef.current?.focus();
    setFocused(true);
  };

  return (
    <div
      ref={wrapperRef}
      className="relative"
      onBlurCapture={(event) => {
        // Safari may report no relatedTarget when clicking a result or delete button.
        if (panelPointerDown.current) return;
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocused(false);
      }}
      onKeyDownCapture={(event) => {
        moveResultFocus(event);
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          inputRef.current?.focus();
          setFocused(false);
        }
      }}
    >
      <Form
        method="get"
        action="/explore"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (!compositionRef.current) searchPosts(value);
        }}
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
          role="combobox"
          aria-label="포스트 및 사용자 검색"
          aria-autocomplete="list"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          placeholder="이슈·주제·포스트·사용자 검색"
          value={value}
          onFocus={() => setFocused(true)}
          onClick={() => setFocused(true)}
          onChange={(event) => {
            setValue(event.target.value);
            setFocused(true);
          }}
          onCompositionStart={() => {
            compositionRef.current = true;
            setComposing(true);
          }}
          onCompositionEnd={() => {
            compositionRef.current = false;
            setComposing(false);
          }}
          onKeyDown={(event) => {
            if (
              compositionRef.current ||
              event.nativeEvent.isComposing ||
              event.keyCode === 229
            ) {
              if (event.key === 'Enter') event.preventDefault();
              return;
            }
            if (event.key === 'ArrowDown' && open) {
              event.preventDefault();
              focusResults();
            }
          }}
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
              restoreInput();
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
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-border bg-surface-raised p-2 text-foreground shadow-lg"
          onPointerDownCapture={() => {
            panelPointerDown.current = true;
          }}
        >
          <div className="flex min-h-10 items-center justify-between gap-3 px-3 pb-1">
            <h2 id={headingId} className="text-sm font-semibold">
              {hasKeyword ? '사용자' : '최근 검색'}
            </h2>
            {!hasKeyword && (
              <Button
                type="button"
                appearance="ghost"
                tone="neutral"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => {
                  recent.clear();
                  restoreInput();
                }}
              >
                전체 삭제
              </Button>
            )}
          </div>
          <div className="max-h-[min(24rem,50dvh)] overflow-y-auto overscroll-contain">
            {!hasKeyword ? (
              <ul>
                {recent.queries.map((keyword) => (
                  <li
                    key={keyword}
                    className="flex items-center gap-1 rounded-xl focus-within:bg-neutral-soft hover:bg-neutral-soft"
                  >
                    <button
                      type="button"
                      data-search-result
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => searchPosts(keyword)}
                    >
                      <Clock3
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{keyword}</span>
                    </button>
                    <Button
                      type="button"
                      appearance="ghost"
                      tone="neutral"
                      size="sm"
                      iconOnly
                      aria-label={`${keyword} 최근 검색어 삭제`}
                      className="mr-1 shrink-0 text-muted-foreground"
                      onClick={() => {
                        recent.remove(keyword);
                        restoreInput();
                      }}
                    >
                      <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : suggestions.status === 'loading' || composing ? (
              <p
                role="status"
                className="flex items-center gap-2 px-3 py-5 text-sm text-muted-foreground"
              >
                <ButtonSpinner className="size-4" />
                사용자를 찾고 있어요…
              </p>
            ) : suggestions.status === 'error' ? (
              <p role="status" className="px-3 py-5 text-sm text-muted-foreground">
                사용자를 불러오지 못했어요. 검색어를 다시 입력해주세요.
              </p>
            ) : suggestions.status === 'idle' ? (
              <p role="status" className="px-3 py-5 text-sm text-muted-foreground">
                이름 또는 @핸들을 입력해주세요.
              </p>
            ) : suggestions.users.length === 0 ? (
              <p role="status" className="px-3 py-5 text-sm text-muted-foreground">
                일치하는 사용자가 없어요.
              </p>
            ) : (
              <ul aria-label="사용자 검색 결과">
                {suggestions.users.map((user) => {
                  const avatar = user.currentAvatar?.renderCache;
                  return (
                    <li key={user.id}>
                      <Link
                        data-search-result
                        to={userProfilePath(user.handle)}
                        onClick={() => {
                          recent.add(value);
                          setFocused(false);
                        }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 outline-none hover:bg-neutral-soft focus-visible:bg-neutral-soft focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Avatar
                          size="sm"
                          alt=""
                          aria-hidden="true"
                          src={
                            avatar?.derivatives?.md?.url ??
                            avatar?.original?.url ??
                            undefined
                          }
                          fallback={
                            avatar?.original?.blurhash ? (
                              <AvatarBlurhash hash={avatar.original.blurhash} />
                            ) : (
                              (user.displayName || user.handle).slice(0, 1)
                            )
                          }
                        />
                        <span className="min-w-0 text-sm">
                          <span className="block truncate font-medium">
                            {user.displayName || user.handle}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            @{user.handle}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
