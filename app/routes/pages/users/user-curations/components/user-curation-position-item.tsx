import { FiExternalLink } from 'react-icons/fi';
import { Link } from 'react-router';

import { Network } from '~/common/network';
import { Badge } from '~/components/ui/badge';
import { useLanguage } from '~/hooks/use-language';
import type { CurationPositionListItem } from '~/lib/api/curation/types/curation.types';
import { cn, formatAtomic, truncateString } from '~/lib/utils';

import type { UserCurationTranslations } from '../data/user-curation-tabs';

const statusVariants = {
  ACTIVE: 'success',
  WITHDRAWING: 'warning',
  EXITED: 'secondary',
  EMERGENCY_EXITED: 'danger',
} as const;

export default function UserCurationPositionItem({
  position,
  t,
}: {
  position: CurationPositionListItem;
  t: UserCurationTranslations;
}) {
  const [language] = useLanguage();

  return (
    <article className="border-b px-4 py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant={statusVariants[position.status]}>
            {t.positionStatus[position.status]}
          </Badge>
          <span className="truncate text-xs text-muted-foreground">
            {t.labels.pool} {truncateString(position.poolId, 18)}
          </span>
        </div>
        <time
          dateTime={position.createdAt}
          className="shrink-0 text-xs text-muted-foreground"
          suppressHydrationWarning
        >
          {formatDate(position.createdAt, language)}
        </time>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Amount label={t.labels.principal} value={position.amountAtomic} />
        <Amount label={t.labels.pendingRewards} value={position.pendingRewardsAtomic} />
        <Amount label={t.labels.claimed} value={position.claimedAtomic} />
      </div>

      <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <span title={position.curatorAddress}>
          {t.labels.wallet} {truncateString(position.curatorAddress, 22)}
        </span>
        <Link
          to={`/blockchains/explorer/${Network.GIWA_SEPOLIA}/txs/${position.stakeTxHash}`}
          className="inline-flex min-w-0 items-center gap-1 font-medium hover:text-foreground hover:underline"
          title={position.stakeTxHash}
        >
          <span className="truncate">
            {t.labels.transaction} {truncateString(position.stakeTxHash, 20)}
          </span>
          <FiExternalLink className="size-3 shrink-0" />
        </Link>
      </div>
    </article>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md bg-secondary/50 px-2.5 py-2.5">
      <p className="truncate text-[10px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          'mt-1 truncate text-xs font-semibold text-foreground/90',
          value === '0' && 'text-muted-foreground',
        )}
        title={`${formatAtomic(value, 6)} tUSDC`}
      >
        {formatAtomic(value, 6)} tUSDC
      </p>
    </div>
  );
}

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
