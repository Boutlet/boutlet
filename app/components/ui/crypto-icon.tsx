import Usdc from '~/components/svg/assets/usdc.svg?react';
import Usdt from '~/components/svg/assets/usdt.svg?react';

interface Props {
  symbol?: string;
  className?: string;
}

export default function CryptoIcon({ symbol, className }: Props) {
  switch (symbol) {
    case 'USDC':
      return <Usdc className={className} />;
    case 'USDT':
      return <Usdt className={className} />;
    default:
      return null;
  }
}
