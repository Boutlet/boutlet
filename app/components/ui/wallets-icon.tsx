import MetaMask from '~/components/svg/wallets/metamask.svg?react';
import Phantom from '~/components/svg/wallets/phantom.svg?react';
import { cn } from '~/lib/utils';

export type Web3Wallet = 'metamask' | 'phantom';

interface WalletsIconProps {
  wallet: string;
  className?: string;
}

export const WalletIcon = ({ wallet, className }: WalletsIconProps) => {
  switch (wallet) {
    case 'metamask':
      return <MetaMask className={className} />;
    case 'phantom':
      return <Phantom className={className} />;
    default:
      return null;
  }
};

interface WalletGroupProps {
  wallets: string[];
  className?: string;
  iconWrapperClassName?: string;
  iconClassName?: string;
}

export const WalletGroup = ({
  wallets,
  className,
  iconWrapperClassName,
  iconClassName,
}: WalletGroupProps) => {
  return (
    <div className={cn('isolate inline-flex t:-space-x-1.75', className)}>
      {wallets.map((wallet, i) => (
        <div
          key={i}
          className={cn(
            'relative rounded-full border bg-muted object-contain p-0.5',
            iconWrapperClassName,
          )}
          style={{ zIndex: wallets.length - i }}
        >
          <WalletIcon wallet={wallet} className={iconClassName} />
        </div>
      ))}
    </div>
  );
};
