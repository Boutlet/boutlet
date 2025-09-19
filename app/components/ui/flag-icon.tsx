interface Props {
  symbol: string;
  className?: string;
}

export default function FlagIcon({ symbol, className }: Props) {
  switch (symbol) {
    case 'USD':
      return <span className={className}>🇺🇸</span>;
    case 'EUR':
      return <span className={className}>🇪🇺</span>;
    case 'JPY':
      return <span className={className}>🇯🇵</span>;
    case 'GBP':
      return <span className={className}>🇬🇧</span>;
    case 'AUD':
      return <span className={className}>🇦🇺</span>;
    case 'CAD':
      return <span className={className}>🇨🇦</span>;
    case 'CHF':
      return <span className={className}>🇨🇭</span>;
    case 'CNY':
      return <span className={className}>🇨🇳</span>;
    case 'HKD':
      return <span className={className}>🇭🇰</span>;
    case 'NZD':
      return <span className={className}>🇳🇿</span>;
    case 'SEK':
      return <span className={className}>🇸🇪</span>;
    case 'KRW':
      return <span className={className}>🇰🇷</span>;
    default:
      return null;
  }
}
