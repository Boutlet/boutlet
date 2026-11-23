import { cn } from 'tailwind-variants';

import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';
import { useHeaderBackAnchor } from '~/routes/layouts/components/header/header-back-context';

import { PostBackButton } from './post-back-button';

export function PostBackToolbar({
  to,
  label,
  fallbackTo,
  fallbackLabel,
  scrollReveal = true,
  revealOnMobile = false,
  contained = false,
  className,
  headerBack = false,
}: {
  to?: string;
  label?: string;
  fallbackTo?: string;
  fallbackLabel?: string;
  scrollReveal?: boolean;
  revealOnMobile?: boolean;
  contained?: boolean;
  className?: string;
  headerBack?: boolean;
}) {
  const isDesktop = useDesktopQuery();
  const registerHeaderBackAnchor = useHeaderBackAnchor();
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useScrollRevealToolbar({ enabled: scrollReveal && (isDesktop || revealOnMobile) });

  const toolbar = (
    <div
      ref={anchorRef}
      style={anchorStyle}
      className={cn('mb-1 shrink-0 t:mb-5', className)}
    >
      <div
        ref={toolbarRef}
        data-post-back-toolbar={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center py-2',
          contained
            ? 'w-full px-3'
            : '-mx-4 w-[calc(100%+2rem)] px-5 t:mx-0 t:w-full t:px-3',
          mode !== 'inline' &&
            'z-30 mx-0 w-full bg-background shadow-sm ring-1 ring-border-subtle/60 d:bg-surface/75 d:backdrop-blur-lg d:backdrop-saturate-100',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        <PostBackButton
          to={to}
          label={label}
          fallbackTo={fallbackTo}
          fallbackLabel={fallbackLabel}
          className={contained ? undefined : '-ml-3 t:ml-0'}
        />
      </div>
    </div>
  );

  return headerBack ? (
    // This wrapper keeps a real post-start position even when mobile hides the toolbar.
    <div ref={registerHeaderBackAnchor} data-header-back-anchor className="flow-root">
      {toolbar}
    </div>
  ) : (
    toolbar
  );
}
