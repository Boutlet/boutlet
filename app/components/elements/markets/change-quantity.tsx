import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

import { cn, toComma } from '~/lib/utils';

interface Props {
  lastPriceChange: number;
  minDecimals?: number;
  maxDecimals?: number;
  className?: string;
  markClassName?: string;
  valueClassName?: string;
}

export default function ChangeQuantity({
  lastPriceChange,
  minDecimals = 0,
  maxDecimals = 8,
  className,
  markClassName,
  valueClassName,
}: Props) {
  const mark =
    lastPriceChange > 0 ? (
      <FaCaretUp className={cn('size-2 text-positive', markClassName)} />
    ) : (
      <FaCaretDown className={cn('size-2 text-negative', markClassName)} />
    );

  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      {lastPriceChange ? mark : null}
      <p
        className={cn(
          'text-[10px] tracking-wide text-muted-foreground',
          {
            'text-positive/80!': lastPriceChange > 0,
            'text-negative/80!': lastPriceChange < 0,
          },
          valueClassName,
        )}
      >
        {lastPriceChange
          ? `${lastPriceChange > 0 ? '+' : ''}${toComma(lastPriceChange, maxDecimals, minDecimals)}`
          : '-'}
      </p>
    </div>
  );
}
