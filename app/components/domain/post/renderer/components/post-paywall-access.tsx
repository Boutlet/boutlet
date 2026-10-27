import { CheckIcon } from 'lucide-react';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { cn } from 'tailwind-variants';

import { paywallNetworkLabel } from '~/components/domain/post/paywall/paywall-reader-copy';
import CopyCheck from '~/components/icons/animated/copy-check';
import { LockIcon } from '~/components/icons/lock-icon';
import { Button } from '~/components/ui/primitives/button';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerTrigger,
} from '~/components/ui/primitives/drawer';
import {
  Popover,
  PopoverCloseButton,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '~/components/ui/primitives/popover';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import { MediaQuery } from '~/hooks/use-media-query';
import type { DraftBundlePaywall } from '~/lib/api/posts/types/post.types';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import { usePaywallAccessCopy } from './paywall-access-copy';
import {
  formatPaywallDate,
  getPaywallAccessView,
  type PaywallAccessView,
  paywallTransactionHref,
} from './paywall-access-model';

const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(MediaQuery.MOBILE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(MediaQuery.MOBILE).matches;
const serverSnapshot = () => false;

/** Shared with the editor's read-only preview; preview never invents a receipt. */
export function PaywallAccessHeader({
  paywall,
  preview = false,
  className,
  actionClassName,
}: {
  paywall?: DraftBundlePaywall;
  preview?: boolean;
  className?: string;
  actionClassName?: string;
}) {
  const copy = usePaywallAccessCopy();
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  const [open, setOpen] = useState(false);
  if (!paywall && !preview) return null;
  const access = paywall ? getPaywallAccessView(paywall) : null;
  const kind = preview ? 'purchased' : access.kind;
  const title = kind === 'author' ? copy.sales : copy.receipt;
  const hasDetails = !preview && (kind === 'author' || kind === 'purchased');
  const details = hasDetails ? (
    <PaywallAccessDetails paywall={paywall} access={access} />
  ) : null;
  const triggerClassName = cn('min-h-11 shrink-0 text-xs t:min-h-8', actionClassName);

  return (
    <div
      data-slot="paywall-access-header"
      data-access-kind={kind}
      className={cn(
        'mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border-subtle pt-2 t:mb-5',
        className,
      )}
    >
      <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-brand-text">
        {kind === 'author' ? (
          <LockIcon className="size-4" />
        ) : (
          <CheckIcon aria-hidden className="size-4 shrink-0" />
        )}
        <span>{copy[kind]}</span>
      </span>
      {hasDetails &&
        (mobile ? (
          <Drawer open={open} onOpenChange={setOpen} swipeDirection="down">
            <DrawerTrigger
              appearance="ghost"
              tone="neutral"
              size="sm"
              className={triggerClassName}
              onClick={(event) => event.stopPropagation()}
            >
              {title}
            </DrawerTrigger>
            <DrawerPanel
              className="pb-[env(safe-area-inset-bottom)] data-[swipe-direction=down]:max-h-[92dvh]"
              closeButtonProps={{ label: copy.close }}
            >
              <DrawerContent className="overflow-hidden">
                <DrawerHeader>
                  <DrawerTitle>{title}</DrawerTitle>
                </DrawerHeader>
                <DrawerBody
                  className="min-h-0 overflow-y-auto overscroll-contain"
                  onClick={(event) => event.stopPropagation()}
                >
                  {details}
                </DrawerBody>
              </DrawerContent>
            </DrawerPanel>
          </Drawer>
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              appearance="ghost"
              tone="neutral"
              size="sm"
              className={triggerClassName}
              onClick={(event) => event.stopPropagation()}
            >
              {title}
            </PopoverTrigger>
            <PopoverContent
              side="bottom"
              align="end"
              arrow={null}
              positionerProps={{ collisionPadding: 12 }}
              className="max-h-(--available-height) w-80 gap-4 overflow-y-auto p-5"
              initialFocus={(interaction) => interaction === 'keyboard'}
              onClick={(event) => event.stopPropagation()}
            >
              <PopoverTitle className="pr-8">{title}</PopoverTitle>
              <PopoverCloseButton label={copy.close} />
              {details}
            </PopoverContent>
          </Popover>
        ))}
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t border-border-subtle py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="m-0 ml-auto min-w-0 text-right text-foreground">{children}</dd>
    </div>
  );
}

export function PaywallAccessDetails({
  paywall,
  access,
}: {
  paywall: DraftBundlePaywall;
  access: PaywallAccessView;
}) {
  const copy = usePaywallAccessCopy();
  const language = useUiLanguage();
  const ui = useUiTranslation();
  const { copy: copyText, isCopied } = useClipboard(1500);
  const networkLabel = (network: string) => paywallNetworkLabel(network, ui);

  if (access.kind === 'author') {
    const activeOptions = paywall.options.filter((option) => option.isActive);
    const options = activeOptions.length ? activeOptions : paywall.options;
    const saleEndsAt =
      paywall.saleEndsAt && Number.isFinite(Date.parse(paywall.saleEndsAt))
        ? paywall.saleEndsAt
        : null;
    const freeUnlockAt =
      paywall.freeUnlockEnabled &&
      paywall.freeUnlockAt &&
      Number.isFinite(Date.parse(paywall.freeUnlockAt))
        ? paywall.freeUnlockAt
        : null;
    return (
      <div className="min-w-0 space-y-4">
        {paywall.title && (
          <p className="text-sm wrap-anywhere text-muted-foreground">{paywall.title}</p>
        )}
        {options.length > 0 && (
          <ul aria-label={copy.prices} className="space-y-3">
            {options.map((option) => (
              <li
                key={option.id}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
              >
                <span className="text-lg font-semibold break-all tabular-nums">
                  {option.priceDisplay}{' '}
                  <span className="text-sm">{option.tokenSymbol}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {networkLabel(option.network)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <dl className="text-sm">
          {saleEndsAt && (
            <DetailRow label={copy.saleEndsAt}>
              <time dateTime={saleEndsAt}>{formatPaywallDate(saleEndsAt, language)}</time>
            </DetailRow>
          )}
          {freeUnlockAt && (
            <DetailRow label={copy.freeUnlockAt}>
              <time dateTime={freeUnlockAt}>
                {formatPaywallDate(freeUnlockAt, language)}
              </time>
            </DetailRow>
          )}
          <DetailRow label={copy.saleCount}>
            {paywall.purchaseCount.toLocaleString(language)}
          </DetailRow>
          <DetailRow label={copy.lastSale}>
            {formatPaywallDate(paywall.lastPurchasedAt, language)}
          </DetailRow>
        </dl>
      </div>
    );
  }
  if (access.kind !== 'purchased') return null;
  const { purchase } = access;
  const txHash = purchase.txHash;
  const transactionHref = paywallTransactionHref(purchase.network, txHash);
  const shortHash =
    txHash &&
    (txHash.length > 20 ? `${txHash.slice(0, 10)}…${txHash.slice(-8)}` : txHash);
  return (
    <div className="min-w-0 space-y-4">
      <div>
        <p className="text-2xl font-semibold break-all tabular-nums">
          {purchase.priceDisplay}{' '}
          <span className="text-base">{purchase.tokenSymbol}</span>
        </p>
        {paywall.title && (
          <p className="mt-2 text-sm wrap-anywhere text-muted-foreground">
            {paywall.title}
          </p>
        )}
      </div>
      <dl className="text-sm">
        <DetailRow label={copy.purchasedAt}>
          {formatPaywallDate(purchase.createdAt, language)}
        </DetailRow>
        <DetailRow label={copy.network}>{networkLabel(purchase.network)}</DetailRow>
        {txHash && (
          <DetailRow label={copy.transaction}>
            <span className="inline-flex min-w-0 items-center justify-end gap-1.5">
              {transactionHref ? (
                <a
                  href={transactionHref}
                  aria-label={`${copy.transactionLink}: ${txHash}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-sm font-mono text-xs text-brand-text underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand-ring"
                >
                  {shortHash}
                </a>
              ) : (
                <span className="font-mono text-xs">{shortHash}</span>
              )}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      appearance="ghost"
                      tone="neutral"
                      size="xs"
                      iconOnly
                      aria-label={isCopied ? copy.copied : copy.copyTransaction}
                      onClick={(event) => {
                        event.stopPropagation();
                        event.preventDefault();
                        void copyText(txHash);
                      }}
                    >
                      <CopyCheck isCopied={isCopied} />
                    </Button>
                  }
                />
                <TooltipContent>
                  {isCopied ? copy.copied : ui('posts.copy_a55b1')}
                </TooltipContent>
              </Tooltip>
            </span>
          </DetailRow>
        )}
      </dl>
    </div>
  );
}
