import { FaCaretDown, FaCaretUp } from 'react-icons/fa';

import { cn, toComma } from '~/lib/utils';

interface Props {
  lastPriceChangePercent: number;
  className?: string;
  markClassName?: string;
  valueClassName?: string;
  symbolClassName?: string;
}

export default function ChangePercent({
  lastPriceChangePercent,
  className,
  markClassName,
  valueClassName,
  symbolClassName,
}: Props) {
  const mark =
    lastPriceChangePercent > 0 ? (
      <FaCaretUp className={cn('size-2 text-positive', markClassName)} />
    ) : (
      <FaCaretDown className={cn('size-2 text-negative', markClassName)} />
    );

  return (
    <div className={cn('flex items-center gap-[1.5px]', className)}>
      {lastPriceChangePercent ? mark : null}
      <p
        className={cn(
          'text-[10px] tracking-wide text-muted-foreground',
          {
            'text-positive/80!': lastPriceChangePercent > 0,
            'text-negative/80!': lastPriceChangePercent < 0,
          },
          valueClassName,
        )}
      >
        {`${lastPriceChangePercent > 0 ? '+' : ''}${toComma(lastPriceChangePercent, 2, 2)}`}
        <span className={cn('pl-[0.5px] text-[8px]', symbolClassName)}>%</span>
      </p>
    </div>
  );
}
