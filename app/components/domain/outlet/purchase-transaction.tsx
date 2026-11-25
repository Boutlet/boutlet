import CopyCheck from '~/components/icons/animated/copy-check';
import { Button } from '~/components/ui/primitives/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '~/components/ui/primitives/tooltip';
import useClipboard from '~/hooks/use-clipboard';
import {
  purchaseCopy,
  type PurchaseDto,
  purchaseTransactionHref,
  shortenPaymentHash,
} from '~/lib/outlet/purchases';

export function PurchaseTransaction({
  purchase,
  language,
}: {
  purchase: PurchaseDto;
  language: string;
}) {
  const text = purchaseCopy(language);
  return (
    <PurchaseCopyValue
      value={purchase.txHash}
      href={purchaseTransactionHref(purchase)}
      linkLabel={text.openExplorer}
      copyLabel={text.copyTransaction}
      copiedLabel={text.copied}
    />
  );
}

export function PurchaseCopyValue({
  value,
  href,
  linkLabel,
  copyLabel,
  copiedLabel,
}: {
  value: string | null;
  href?: string | null;
  linkLabel?: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const { copy, isCopied } = useClipboard(1500);
  if (!value) return <>—</>;
  return (
    <span className="inline-flex min-w-0 items-center justify-end gap-1.5">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${linkLabel}: ${value}`}
          title={value}
          className="rounded-sm text-brand-text underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand-ring"
        >
          {shortenPaymentHash(value)}
        </a>
      ) : (
        <span title={value}>{shortenPaymentHash(value)}</span>
      )}
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              size="xs"
              appearance="ghost"
              tone="neutral"
              iconOnly
              aria-label={isCopied ? copiedLabel : copyLabel}
              onClick={() => void copy(value)}
            >
              <CopyCheck isCopied={isCopied} />
            </Button>
          }
        />
        <TooltipContent>{isCopied ? copiedLabel : copyLabel}</TooltipContent>
      </Tooltip>
      <span role="status" className="sr-only">
        {isCopied && copiedLabel}
      </span>
    </span>
  );
}
