import type { UserAccountPreview } from '~/common/types/data.types';
import CopyCheck from '~/components/motion/icons/copy-check';
import { Button } from '~/components/ui/button';
import useClipboard from '~/hooks/use-clipboard';
import { cn, truncateString } from '~/lib/utils';

import useUserAccountsLoaderData from '../hooks/use-user-accounts-loader-data';
import UserAccountMore from './user-account-more';

interface Props {
  account: UserAccountPreview;
  onEditAccountLabel: (account: UserAccountPreview) => void;
  onAccountRemove: (account: UserAccountPreview) => void;
  onSetPrimaryAccount: (account: UserAccountPreview) => void;
  className?: string;
}

export default function UserAccountItem({
  account,
  onEditAccountLabel,
  onAccountRemove,
  onSetPrimaryAccount,
  className,
}: Props) {
  const { t } = useUserAccountsLoaderData();
  const { copy, isCopied } = useClipboard(1500);

  return (
    <div
      className={cn(
        'flex items-center justify-between rounded px-0 py-4 d:px-3',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-2">
          <p className="text-[15px] font-medium text-foreground/90">
            {account.label || account.address.slice(2, 6)}
          </p>
          <span
            className={cn(
              'rounded-full bg-muted/80 px-1.75 py-0.5 text-xs font-medium tracking-tight',
              {
                'text-muted-foreground/80': account.kind === 'EOA',
                'text-foreground': account.kind === 'SMART_ACCOUNT',
              },
            )}
          >
            {t.tabs[account.kind]}
          </span>
          {account.isPrimary && (
            <span className="rounded-full bg-brand/10 px-1.75 py-0.5 text-xs font-medium tracking-tight text-brand/80">
              {t.primaryWallet}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <p className="text-sm text-muted-foreground/80">
            <span className="hidden @lg:inline">{account.address}</span>
            <span className="inline @lg:hidden">
              {truncateString(account.address, 24)}
            </span>
          </p>
          <Button variant="ghost" size="icon-xs" onClick={() => copy(account.address)}>
            <CopyCheck className="text-foreground/70" isCopied={isCopied} />
          </Button>
        </div>
      </div>

      <UserAccountMore
        account={account}
        onEditAccountLabel={onEditAccountLabel}
        onAccountRemove={onAccountRemove}
        onSetPrimaryAccount={onSetPrimaryAccount}
      />
    </div>
  );
}
