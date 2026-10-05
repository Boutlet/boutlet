import { ArrowLeft } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';

export function PostBackButton({
  label,
  className,
  navigationPending = false,
  onNavigationStart,
  onNavigationError,
}: {
  label?: string;
  className?: string;
  navigationPending?: boolean;
  onNavigationStart?: () => void;
  onNavigationError?: () => void;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const navigate = useNavigate();
  const { key: entryKey } = useLocation();
  const [canGoBack, setCanGoBack] = useState(false);
  const inFlight = useRef(false);

  useLayoutEffect(() => {
    // POP changes browser history before the router commits the destination.
    // Snapshot availability per committed entry so the old button keeps its label.
    setCanGoBack((window.history.state?.idx ?? 0) > 0);
  }, [entryKey]);

  return (
    <Button
      type="button"
      size="sm"
      tone="neutral"
      appearance="ghost"
      aria-busy={navigationPending || undefined}
      aria-disabled={navigationPending || undefined}
      className={cn('text-sm font-normal text-muted-foreground', className)}
      onClick={async () => {
        if (inFlight.current || navigationPending) return;
        inFlight.current = true;
        onNavigationStart?.();
        try {
          if (canGoBack) await navigate(-1);
          else await navigate(getLocalizedSitePath('/', language));
        } catch (error) {
          onNavigationError?.();
          console.error('Failed to navigate from the post back button', error);
        } finally {
          inFlight.current = false;
        }
      }}
    >
      <ArrowLeft aria-hidden="true" />
      {canGoBack ? (label ?? ui('posts.back_7badb')) : ui('posts.home_13a46')}
    </Button>
  );
}
