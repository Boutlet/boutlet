import { ArrowLeft } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

export function PostBackButton({
  to,
  label,
  fallbackTo,
  fallbackLabel,
  className,
  navigationPending = false,
  onNavigationStart,
  onNavigationError,
}: {
  to?: string;
  label?: string;
  fallbackTo?: string;
  fallbackLabel?: string;
  className?: string;
  navigationPending?: boolean;
  onNavigationStart?: () => void;
  onNavigationError?: () => void;
}) {
  const ui = useUiTranslation();
  const navigate = useNavigate();
  const { key: entryKey } = useLocation();
  const [canGoBack, setCanGoBack] = useState(false);
  const inFlight = useRef(false);
  const destination = to ?? (canGoBack ? undefined : fallbackTo);

  useLayoutEffect(() => {
    // POP changes browser history before the router commits the destination.
    // Snapshot availability per committed entry so the old button keeps its label.
    setCanGoBack((window.history.state?.idx ?? 0) > 0);
  }, [entryKey]);

  return (
    <Button
      type={destination ? undefined : 'button'}
      nativeButton={!destination}
      render={destination ? <Link to={destination} /> : undefined}
      size="sm"
      tone="neutral"
      appearance="ghost"
      aria-busy={navigationPending || undefined}
      aria-disabled={navigationPending || undefined}
      className={cn('text-sm font-normal text-muted-foreground', className)}
      onClick={async (event) => {
        if (inFlight.current || navigationPending) {
          event.preventDefault();
          return;
        }
        if (
          destination &&
          (event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey)
        )
          return;
        if (destination) event.preventDefault();
        inFlight.current = true;
        onNavigationStart?.();
        try {
          if (destination) await navigate(destination);
          else if (canGoBack) await navigate(-1);
          else await navigate('/');
        } catch (error) {
          onNavigationError?.();
          console.error('Failed to navigate from the post back button', error);
        } finally {
          inFlight.current = false;
        }
      }}
    >
      <ArrowLeft aria-hidden="true" />
      {to || canGoBack
        ? (label ?? ui('posts.back_7badb'))
        : fallbackTo
          ? (fallbackLabel ?? ui('posts.back_7badb'))
          : ui('posts.home_13a46')}
    </Button>
  );
}
