import { Link } from 'react-router';

import { Network } from '~/common/network';
import NetworkIcon from '~/components/ui/network-icon';
import { useLanguage } from '~/hooks/use-language';
import type { PaywallPurchase } from '~/lib/api/purchases/types/purchase.types';
import { cn, truncateString } from '~/lib/utils';

import usePurchasesLoaderData from '../hooks/use-purchases-loader-data';

export default function PurchaseItem({ purchase }: { purchase: PaywallPurchase }) {
  const { t } = usePurchasesLoaderData();
  const [language] = useLanguage();
  const post = purchase.paywall.post;
  const postText =
    post.title?.trim() || post.previewText?.replace(/\s+/g, ' ').trim() || t.untitledPost;
  const paidAt = purchase.settledAt || purchase.createdAt;
  const networkLabel = t.networks[purchase.network] || purchase.network;

  return (
    <Link
      to={`/posts/${encodeURIComponent(post.id)}`}
      aria-label={postText}
      className="group flex min-w-0 items-center gap-3 border-b px-4 py-4 transition-colors last:border-b-0 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span
          className="flex items-center gap-1.5 text-sm text-muted-foreground"
          title={t.paidAt}
        >
          <time dateTime={paidAt} suppressHydrationWarning>
            {formatPaidAt(paidAt, language)}
          </time>
        </span>
        <p
          className={cn('truncate text-[15px] tracking-tight text-foreground/80', {
            'font-medium text-foreground/90': post.title,
            'text-muted-foreground': !post.title && !post.previewText,
          })}
        >
          {postText}
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <span
            className="flex min-w-0 items-center gap-1.5"
            title={`${t.network}: ${networkLabel}`}
          >
            <NetworkIcon network={purchase.network} className="size-3.5 shrink-0" />
            <span className="truncate">
              {networkLabel}
              {purchase.network === Network.GIWA_SEPOLIA && (
                <span className="ml-0.5 truncate">{t.networks.testnet}</span>
              )}
            </span>

            <Link
              to={`/blockchains/explorer/${purchase.network}/txs/${purchase.txHash}`}
              className="ml-1 cursor-pointer font-medium hover:underline"
            >
              {truncateString(purchase.txHash, 24)}
            </Link>
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <p className="text-[15px] font-semibold whitespace-nowrap text-foreground">
          {purchase.priceDisplay}{' '}
          <span className="text-sm font-medium text-muted-foreground">
            {purchase.tokenSymbol}
          </span>
        </p>
      </div>
    </Link>
  );
}

function formatPaidAt(value: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
