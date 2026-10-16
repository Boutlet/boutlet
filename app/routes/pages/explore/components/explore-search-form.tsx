import { Clock3, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Form, Link, useLocation, useSubmit } from 'react-router';

import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { Input } from '~/components/ui/primitives/input';
import { EXPLORE_QUERY_MAX_LENGTH } from '~/lib/explore/explore-filters';
import { canSearchExploreUsers } from '~/lib/explore/explore-user-search';
import { useExploreRecentSearches } from '~/lib/explore/use-explore-recent-searches';
import { useExploreUserSuggestions } from '~/lib/explore/use-explore-user-suggestions';
import { useUiTranslation } from '~/lib/i18n';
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
  const ui = useUiTranslation();
  const { pathname, search } = useLocation();
  const [value, setValue] = useState(query);
  const [focused, setFocused] = useState(false);
  const compositionRef = useRef(false);
  const panelActivationPending = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const headingId = useId();
  const submit = useSubmit();
  const recent = useExploreRecentSearches(viewerId);
  const hasKeyword = !!value.trim();
  const searchEnabled = focused && !loading && canSearchExploreUsers(value);
  const suggestions = useExploreUserSuggestions(value, searchEnabled, viewerId);
  const open =
    focused &&
    !loading &&
    (hasKeyword
      ? suggestions.status === 'error' || suggestions.users.length > 0
      : recent.queries.length > 0);
  useEffect(() => {
    if (!focused) return;
    const dismiss = (event: Event) => {
      if (!(event.target instanceof Node) || !panelRef.current?.contains(event.target))
        panelActivationPending.current = false;
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target))
        setFocused(false);
    };
    const release = () => {
      panelActivationPending.current = false;
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('touchstart', dismiss, { passive: true });
    // Touch compatibility mouse/focus events may follow pointerup. Keep results
    // mounted through that blur; release only after React handles the click.
    document.addEventListener('click', release);
    document.addEventListener('pointercancel', release);
    document.addEventListener('touchcancel', release);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('touchstart', dismiss);
      document.removeEventListener('click', release);
      document.removeEventListener('pointercancel', release);
      document.removeEventListener('touchcancel', release);
      panelActivationPending.current = false;
    };
  }, [focused]);

  const searchPosts = (raw: string) => {
    const keyword = raw.trim().slice(0, EXPLORE_QUERY_MAX_LENGTH);
    recent.add(keyword);
    setValue(keyword);
    setFocused(false);
    const params = new URLSearchParams(search);
    if (keyword) params.set('q', keyword);
    else params.delete('q');
    if (sort !== 'recommended') params.set('sort', sort);
    else params.delete('sort');
    params.delete('cursor');
    void submit(params, { method: 'get', action: pathname });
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
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        // Mobile WebKit can report body/html while dismissing the keyboard.
        // These transient focus targets must not remove the pending tap target.
        if (
          panelActivationPending.current &&
          (next === null || next === document.body || next === document.documentElement)
        )
          return;
        panelActivationPending.current = false;
        setFocused(false);
      }}
      onKeyDownCapture={(event) => {
        panelActivationPending.current = false;
        moveResultFocus(event);
        if (event.key === 'Escape' && focused) {
          event.preventDefault();
          inputRef.current?.focus();
          setFocused(false);
        }
      }}
    >
      <Form
        method="get"
        action={pathname}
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
        {sort !== 'recommended' && <input type="hidden" name="sort" value={sort} />}
        <Input
          ref={inputRef}
          name="q"
          type="search"
          role="combobox"
          aria-label={ui('explore.searchPostsAndPeople_bcc2a')}
          aria-autocomplete="list"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          placeholder={ui('explore.searchTopicsPostsAndPeople_e92c3')}
          value={value}
          onFocus={() => {
            panelActivationPending.current = false;
            setFocused(true);
          }}
          onClick={() => setFocused(true)}
          onChange={(event) => {
            setValue(event.target.value);
            setFocused(true);
          }}
          onCompositionStart={() => {
            compositionRef.current = true;
          }}
          onCompositionEnd={() => {
            compositionRef.current = false;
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
            aria-label={ui('explore.clearSearchText_4ad5c')}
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
          {ui('explore.search_4f5a3')}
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
          onPointerDownCapture={(event) => {
            panelActivationPending.current = true;
            // Keep the keyboard and viewport stable until the Link/button click.
            // Canceling pointerdown suppresses compatibility mouse focus events,
            // while allowing normal clicks and native touch scrolling.
            if (event.pointerType === 'touch' || event.pointerType === 'pen')
              event.preventDefault();
          }}
          onTouchStartCapture={() => {
            panelActivationPending.current = true;
          }}
          onMouseDownCapture={(event) => {
            // Also cover compatibility mousedown and Safari without Pointer Events.
            if (event.button === 0) event.preventDefault();
          }}
        >
          <div className="flex min-h-10 items-center justify-between gap-3 px-3 pb-1">
            <h2 id={headingId} className="text-sm font-semibold">
              {hasKeyword ? ui('explore.user_5c50d') : ui('explore.recentSearches_d7fe4')}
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
                {ui('explore.clearAll_90334')}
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
                      aria-label={ui('explore.removeValueFromRecentSearches_6847d', {
                        p0: keyword,
                      })}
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
            ) : suggestions.status === 'error' ? (
              <p role="status" className="px-3 py-5 text-sm text-muted-foreground">
                {ui('explore.weCouldnTLoadUsersPleaseTryEnteringYourSearch_c0a1e')}
              </p>
            ) : (
              <ul aria-label={ui('explore.userSearchResults_5b90b')}>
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
