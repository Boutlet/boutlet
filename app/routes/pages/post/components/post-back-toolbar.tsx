import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';
import { useUiTranslation } from '~/lib/i18n';

function hasInAppHistory() {
  if (typeof window === 'undefined') return false;
  return (window.history.state?.idx ?? 0) > 0;
}

export function PostBackToolbar({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  const ui = useUiTranslation();
  const navigate = useNavigate();
  const isDesktop = useDesktopQuery();
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useScrollRevealToolbar({ enabled: isDesktop });
  const canGoBack = hasInAppHistory();

  return (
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
          '-mx-4 flex w-[calc(100%+2rem)] min-w-0 items-center px-5 py-2 t:mx-0 t:w-full t:px-3',
          mode !== 'inline' &&
            'z-30 bg-surface/75 shadow-sm ring-1 ring-border-subtle/60 backdrop-blur-lg backdrop-saturate-100',
          animate &&
            'transition-transform duration-200 ease-out motion-reduce:transition-none',
          mode === 'hidden' && 'pointer-events-none -translate-y-[calc(100%+0.75rem)]',
        )}
      >
        <Button
          type="button"
          size="sm"
          tone="neutral"
          appearance="ghost"
          className="-ml-3 text-sm font-normal text-muted-foreground t:ml-0"
          onClick={() => {
            if (canGoBack) void navigate(-1);
            else void navigate('/');
          }}
        >
          <ArrowLeft aria-hidden="true" />
          {canGoBack ? (label ?? ui('posts.back_7badb')) : ui('posts.home_13a46')}
        </Button>
      </div>
    </div>
  );
}
