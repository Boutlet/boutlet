import { type ReactNode, useState } from 'react';
import { cn } from 'tailwind-variants';

import { WalletIcon } from '~/components/icons';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';

import { usePaywallAccessCopy } from './paywall-access-copy';
import { getPaywallAccessView } from './paywall-access-model';
import { PaywallAccessDetails } from './post-paywall-access';
import styles from './post-paywall-region.module.css';

/** An already-authorized detail section stays in the normal reading flow. The
 * gutter control is supplemental metadata; it never changes payment or access. */
export function PostPaywallRegion({
  paywall,
  children,
  className,
}: {
  paywall: DraftBundlePaywall;
  children: ReactNode;
  className?: string;
}) {
  const copy = usePaywallAccessCopy();
  const access = getPaywallAccessView(paywall);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const hasDetails = access.kind === 'author' || access.kind === 'purchased';
  const title =
    access.kind === 'author' ? copy.sales : hasDetails ? copy.receipt : copy.regionInfo;

  return (
    <section
      data-slot="paywall-reading-region"
      data-paywall-key={paywall.key}
      data-access-kind={access.kind}
      data-highlighted={open || hovered || focused || undefined}
      className={cn(styles.region, className)}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          iconOnly
          appearance="ghost"
          tone="neutral"
          size="sm"
          className={styles.trigger}
          data-paywall-region-trigger
          aria-label={`${copy.regionInfo}: ${copy[access.kind]}`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onClick={(event) => event.stopPropagation()}
        >
          <WalletIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="start"
          arrow={null}
          positionerProps={{
            collisionPadding: 12,
            collisionAvoidance: { side: 'flip', align: 'shift', fallbackAxisSide: 'end' },
          }}
          className="max-h-(--available-height) w-80 max-w-[calc(100vw-1.5rem)] gap-4 overflow-y-auto p-5"
          initialFocus={(interaction) => interaction === 'keyboard'}
          onClick={(event) => event.stopPropagation()}
        >
          <PopoverTitle className="pr-8">{title}</PopoverTitle>
          <PopoverCloseButton label={copy.close} />
          <p className="text-xs text-muted-foreground">{copy[access.kind]}</p>
          {hasDetails ? (
            <PaywallAccessDetails paywall={paywall} access={access} />
          ) : (
            paywall.title && <p className="text-sm wrap-anywhere">{paywall.title}</p>
          )}
        </PopoverContent>
      </Popover>
      {children}
    </section>
  );
}
