import type { Exchange } from '~/common/constants';
import { ExchangeIcon } from '~/components/ui/exchange-icon';
import { cn } from '~/lib/utils';

interface Props {
  exchanges: Exchange[];
}

export default function TickerExchanges({ exchanges }: Props) {
  return (
    <div className="isolate inline-flex -space-x-[11px] t:-space-x-[9.5px]">
      {exchanges.map((exchange, i) => (
        <div
          key={i}
          className={cn(
            'relative rounded-full border-1 bg-background object-contain p-1',
          )}
          style={{ zIndex: exchanges.length - i }}
        >
          <ExchangeIcon exchange={exchange} className="text-foreground/75" />
        </div>
      ))}
    </div>
  );
}
