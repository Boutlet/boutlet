import { flushSync } from 'react-dom';

import type { Exchange } from '~/common/constants';
import { ToggleGroup, ToggleGroupItem } from '~/components/animate-ui/base/toggle-group';
import { ExchangeIcon } from '~/components/elements/markets/exchange-icon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { cn } from '~/lib/utils';

import useCryptoLoaderData from '../../../hooks/use-crypto-loader-data';

interface Props {
  exchanges: Exchange[];
  exchange: Exchange;
  handleExchangeChange: (value: Exchange) => void;
  pairs: { [key in Exchange]?: string };
  className?: string;
}

export default function CryptoChartExchange({
  exchange,
  exchanges,
  handleExchangeChange,
  pairs,
  className,
}: Props) {
  const { t } = useCryptoLoaderData();

  return (
    <ToggleGroup
      value={[exchange]}
      defaultValue={[]}
      onValueChange={(value) => flushSync(() => handleExchangeChange(value[0] as any))}
      className={className}
      activeClassName="bg-secondary/80"
    >
      <TooltipProvider delay={200}>
        {exchanges.map((exc) => (
          <Tooltip key={exc}>
            <TooltipTrigger>
              <ToggleGroupItem
                aria-label={exc}
                size="sm"
                value={exc}
                scaleBounce={false}
                className={cn(
                  'size-6.5 min-w-6.5! px-0! text-muted-foreground/80 @xl:size-8',
                  {
                    'text-foreground': exchange === exc,
                  },
                )}
                disabled={exchange === exc}
              >
                <ExchangeIcon exchange={exc} className="size-4 @xl:size-4.5" />
              </ToggleGroupItem>
            </TooltipTrigger>
            <TooltipContent className="tracking-tight">{`${t.exchanges[exc]} ${pairs[exc].replace('-', '/')} ${t.exchanges.chart}`}</TooltipContent>
          </Tooltip>
        ))}
      </TooltipProvider>
    </ToggleGroup>
  );
}
