import numbro from 'numbro';
import { memo } from 'react';

interface Props {
  value: number;
}

export default memo(function CryptoCountStat({ value }: Props) {
  return (
    <p className="text-[13px] leading-[13px] font-normal text-foreground/90">
      <span className="tabular-nums">
        {numbro(value ?? 0)
          .format({ average: true, mantissa: 2 })
          .toUpperCase()}
      </span>
    </p>
  );
});
