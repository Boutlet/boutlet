import { FiExternalLink } from 'react-icons/fi';
import { Link } from 'react-router';

import { Network } from '~/common/network';
import { Badge } from '~/components/ui/badge';
import { useLanguage } from '~/hooks/use-language';
import type { CurationTransactionListItem } from '~/lib/api/curation/types/curation.types';
import { formatAtomic, truncateString } from '~/lib/utils';

import type { UserCurationTranslations } from '../data/user-curation-tabs';

const statusVariants = {
  REPORTED: 'warning',
  CONFIRMED: 'success',
  REVERTED: 'danger',
  REORGED: 'info',
} as const;

export default function UserCurationTransactionItem({
  transaction,
  t,
}: {
  transaction: CurationTransactionListItem;
  t: UserCurationTranslations;
}) {
  const [language] = useLanguage();
  const eventAt = transaction.confirmedAt || transaction.createdAt;
  const walletLabel =
    transaction.userAccount?.label ||
    truncateString(transaction.userAccount?.address || transaction.curatorAddress, 22);

  return (
    <article className="border-b px-4 py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm font-medium text-foreground/90">
            {t.transactionAction[transaction.action]}
          </p>
          <Badge variant={statusVariants[transaction.status]}>
            {t.transactionStatus[transaction.status]}
          </Badge>
        </div>
        <time
          dateTime={eventAt}
          className="shrink-0 text-xs text-muted-foreground"
          suppressHydrationWarning
        >
          {formatDate(eventAt, language)}
        </time>
      </div>

      {transaction.authorization && (
        <p className="mt-2 text-sm font-semibold text-foreground/90">
          {formatAtomic(transaction.authorization.amountAtomic, 6)} tUSDC
        </p>
      )}

      <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span title={transaction.poolId}>
          {t.labels.pool} {truncateString(transaction.poolId, 18)}
        </span>
        <span title={transaction.userAccount?.address || transaction.curatorAddress}>
          {t.labels.wallet} {walletLabel}
        </span>
        <span>
          {t.labels.chain} {transaction.chainId}
        </span>
        {transaction.blockNumber && (
          <span>
            {t.labels.block} {transaction.blockNumber}
          </span>
        )}
      </div>

      <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        {transaction.chainId === 91342 ? (
          <Link
            to={`/blockchains/explorer/${Network.GIWA_SEPOLIA}/txs/${transaction.txHash}`}
            className="inline-flex min-w-0 items-center gap-1 font-medium hover:text-foreground hover:underline"
            title={transaction.txHash}
          >
            <span className="truncate">
              {t.labels.transaction} {truncateString(transaction.txHash, 26)}
            </span>
            <FiExternalLink className="size-3 shrink-0" />
          </Link>
        ) : (
          <span className="truncate" title={transaction.txHash}>
            {t.labels.transaction} {truncateString(transaction.txHash, 26)}
          </span>
        )}
      </div>

      {transaction.failureReason && (
        <p className="mt-2 rounded-md bg-danger/10 px-2.5 py-2 text-xs text-danger-foreground">
          {t.labels.failureReason}: {transaction.failureReason}
        </p>
      )}
    </article>
  );
}

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
