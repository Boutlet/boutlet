import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import { useNativeShell } from '~/components/domain/native-shell-provider';
import {
  type PostFeedLayout,
  PostFeedLayoutToggle,
} from '~/components/domain/post/post-feed-layout-toggle';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';

type PostFeedToolbarProps = {
  label: ReactNode;
  layout: PostFeedLayout;
  onLayoutChange: (layout: PostFeedLayout) => void;
};

export function PostFeedToolbar({ label, layout, onLayoutChange }: PostFeedToolbarProps) {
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
        <h2 className="font-semibold">{label}</h2>
        <PostFeedLayoutToggle
          layout={layout}
          onLayoutChange={onLayoutChange}
          className="hidden t:block"
        />
      </div>
    </div>
  );
}
