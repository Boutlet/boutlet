import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useDesktopQuery } from '~/hooks/use-media-query';
import { useScrollRevealToolbar } from '~/hooks/use-scroll-reveal-toolbar';

export function PostBackToolbar({ label = '뒤로가기' }: { label?: string }) {
  const navigate = useNavigate();
  const isDesktop = useDesktopQuery();
  const { anchorRef, toolbarRef, mode, animate, anchorStyle, toolbarStyle } =
    useScrollRevealToolbar({ enabled: isDesktop });

  return (
    <div ref={anchorRef} style={anchorStyle} className="mb-5 shrink-0">
      <div
        ref={toolbarRef}
        data-post-back-toolbar={mode}
        style={toolbarStyle}
        inert={mode === 'hidden' || undefined}
        aria-hidden={mode === 'hidden' || undefined}
        className={cn(
          'flex min-w-0 items-center px-3 py-2',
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
          className="text-sm font-normal text-muted-foreground"
          onClick={() => void navigate(-1)}
        >
          <ArrowLeft aria-hidden="true" />
          {label}
        </Button>
      </div>
    </div>
  );
}
