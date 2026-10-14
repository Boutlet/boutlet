import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import {
  type PostFeedLayout,
  PostFeedLayoutToggle,
} from '~/components/domain/post/post-feed-layout-toggle';
import { Button } from '~/components/ui/primitives/button';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';
import { useUiTranslation } from '~/lib/i18n';

export type HomeFeedLayout = PostFeedLayout;

type HomeFeedToolbarProps = {
  layout: HomeFeedLayout;
  onLayoutChange: (layout: HomeFeedLayout) => void;
  filterContent?: ReactNode;
  sort?: 'recommended' | 'latest';
  onSortChange?: (sort: 'recommended' | 'latest') => void;
};

export function HomeFeedToolbar({
  layout,
  onLayoutChange,
  filterContent,
  sort = 'recommended',
  onSortChange,
}: HomeFeedToolbarProps) {
  const ui = useUiTranslation();
  const desktop = useDesktopQuery();
  const shell = useNativeShell();
  const isDesktop = desktop && !shell.available;
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useScrollRevealToolbar({ enabled: isDesktop });
  return (
    <div ref={anchorRef} style={anchorStyle}>
      <div
        ref={toolbarRef}
        data-feed-toolbar={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center justify-between gap-3 px-0 py-0 t:px-3 t:py-3',
          mode !== 'inline' &&
            'z-30 bg-background shadow-sm ring-1 ring-border-subtle/60 d:bg-surface/75 d:backdrop-blur-lg d:backdrop-saturate-100',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        {filterContent ?? (
          <div
            role="group"
            aria-label={ui('shared.sortFeed_01eac')}
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              tone="neutral"
              appearance={sort === 'recommended' ? 'solid' : 'outline'}
              aria-pressed={sort === 'recommended'}
              onClick={() => onSortChange?.('recommended')}
              className="h-10 rounded-full px-5 shadow-none"
            >
              {ui('shared.recommended_4b0ea')}
            </Button>
            <Button
              type="button"
              tone="neutral"
              appearance={sort === 'latest' ? 'solid' : 'outline'}
              aria-pressed={sort === 'latest'}
              onClick={() => onSortChange?.('latest')}
              className="h-10 rounded-full px-5"
            >
              {ui('shared.latest_d14e2')}
            </Button>
          </div>
        )}
        <PostFeedLayoutToggle
          layout={layout}
          onLayoutChange={onLayoutChange}
          className="hidden t:block"
        />
      </div>
    </div>
  );
}
