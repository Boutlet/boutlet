import { Star } from 'lucide-react';
import { useId } from 'react';

import { Button } from '~/components/ui/primitives/button';
import type { OutletProduct } from '~/lib/outlet/outlet.types';
import { useOutletFavorite } from '~/lib/outlet/use-outlet-favorite';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { outletCopy } from './outlet-copy';

/** Sits beside the card link so saving never opens the paid section. */
export function OutletFavoriteButton({
  product,
  viewerId,
  language,
}: {
  product: OutletProduct;
  viewerId: string | null;
  language: string;
}) {
  const copy = outletCopy(language);
  const { isFavorite, pending, toggle, error } = useOutletFavorite(product, viewerId);
  const errorId = useId();
  const title = product.section.title || product.post?.title || copy.sectionFallback;
  const label = `${isFavorite ? copy.removeFavorite : copy.addFavorite}: ${title}`;
  // Unavailable saved items can still be removed from the viewer's list.
  const disabled = product.section.status === 'unavailable' && !isFavorite;
  return (
    <>
      <Button
        type="button"
        appearance="ghost"
        tone="neutral"
        iconOnly
        size="sm"
        loading={pending}
        disabled={disabled}
        aria-pressed={isFavorite}
        aria-label={label}
        aria-describedby={error ? errorId : undefined}
        title={label}
        className={`absolute top-2 right-2 z-10 size-9 rounded-full backdrop-blur-sm ${isFavorite ? 'bg-brand-soft text-brand-text' : 'bg-surface/60 text-muted-foreground'}`}
        onClick={() => {
          if (pending || disabled) return;
          if (!viewerId) {
            openLoginDialog();
            return;
          }
          void toggle();
        }}
      >
        <Star
          aria-hidden="true"
          className={
            isFavorite
              ? 'size-4.5 fill-brand text-brand-text'
              : 'size-4.5 text-muted-foreground'
          }
          strokeWidth={1.75}
        />
      </Button>
      {error && (
        <p id={errorId} role="alert" className="px-3 pb-3 text-xs text-danger-text">
          {copy.favoriteError}
        </p>
      )}
    </>
  );
}
