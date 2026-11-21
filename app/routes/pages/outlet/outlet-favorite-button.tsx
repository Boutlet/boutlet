import { useId } from 'react';

import { HeartIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import type { OutletProduct } from '~/lib/outlet/outlet.types';
import { useOutletFavorite } from '~/lib/outlet/use-outlet-favorite';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import { outletCopy } from './outlet-copy';

/** Sits beside the card link so saving never opens the product. */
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
  const title =
    product.kind === 'service'
      ? product.service.title || copy.paidService
      : product.section.title || product.post?.title || copy.sectionFallback;
  const label = `${isFavorite ? copy.removeFavorite : copy.addFavorite}: ${title}`;
  // Unavailable saved items can still be removed from the viewer's list.
  const unavailable =
    product.kind === 'service'
      ? !product.service.available
      : product.section.status === 'unavailable';
  const disabled = unavailable && !isFavorite;
  return (
    <>
      <Button
        type="button"
        appearance="ghost"
        tone="neutral"
        iconOnly
        size="xs"
        disabled={disabled}
        aria-pressed={isFavorite}
        aria-label={label}
        aria-describedby={error ? errorId : undefined}
        title={label}
        className="absolute top-1 right-1 z-10 size-7 rounded-full bg-transparent hover:bg-transparent active:bg-transparent"
        onClick={() => {
          if (pending || disabled) return;
          if (!viewerId) {
            openLoginDialog();
            return;
          }
          void toggle();
        }}
      >
        <HeartIcon
          aria-hidden="true"
          className={
            isFavorite
              ? 'size-3.75 fill-brand text-brand-text'
              : 'size-3.75 fill-surface/40 text-muted-foreground/60'
          }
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
