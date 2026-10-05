import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import { cn } from 'tailwind-variants';

import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';

export function PostBackButton({
  label,
  className,
}: {
  label?: string;
  className?: string;
}) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const navigate = useNavigate();
  const canGoBack = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0;

  return (
    <Button
      type="button"
      size="sm"
      tone="neutral"
      appearance="ghost"
      className={cn('text-sm font-normal text-muted-foreground', className)}
      onClick={() => {
        if (canGoBack) void navigate(-1);
        else void navigate(getLocalizedSitePath('/', language));
      }}
    >
      <ArrowLeft aria-hidden="true" />
      {canGoBack ? (label ?? ui('posts.back_7badb')) : ui('posts.home_13a46')}
    </Button>
  );
}
