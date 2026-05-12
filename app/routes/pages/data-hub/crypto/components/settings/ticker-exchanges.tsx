import type { Exchange } from '~/common/constants';
import { ExchangeIcon } from '~/components/elements/markets/exchange-icon';
import { cn } from '~/lib/utils';

interface Props {
  exchanges: Exchange[];
}

export default function TickerExchanges({ exchanges }: Props) {
  return (
    <div className="flex items-center gap-0.5">
      <div className="isolate inline-flex -space-x-2.75 t:-space-x-[9.5px]">
        {Array.from({ length: Math.min(4, exchanges.length) }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'relative rounded-full border bg-background object-contain p-1',
            )}
            style={{ zIndex: exchanges.length - i }}
          >
            <ExchangeIcon exchange={exchanges[i]} className="text-foreground/75" />
          </div>
        ))}
      </div>
      {exchanges.length > 4 && (
        <span className="text-[11px] leading-2.75 tracking-tight text-foreground/65 select-none">
          +{exchanges.length - 4}
        </span>
      )}
    </div>
  );
}
