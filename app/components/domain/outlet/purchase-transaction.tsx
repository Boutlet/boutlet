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
  const { copy, isCopied } = useClipboard(1500);
  const text = purchaseCopy(language),
    hash = purchase.txHash;
  if (!hash) return <>—</>;
  const href = purchaseTransactionHref(purchase);
  return (
    <span className="inline-flex min-w-0 items-center justify-end gap-1.5">
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${text.openExplorer}: ${hash}`}
          title={hash}
          className="rounded-sm text-brand-text underline underline-offset-4 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand-ring"
        >
          {shortenPaymentHash(hash)}
        </a>
      ) : (
        <span title={hash}>{shortenPaymentHash(hash)}</span>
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
              aria-label={isCopied ? text.copied : text.copyTransaction}
              onClick={() => void copy(hash)}
            >
              <CopyCheck isCopied={isCopied} />
            </Button>
          }
        />
        <TooltipContent>{isCopied ? text.copied : text.copyTransaction}</TooltipContent>
      </Tooltip>
      <span role="status" className="sr-only">
        {isCopied && text.copied}
      </span>
    </span>
  );
}
