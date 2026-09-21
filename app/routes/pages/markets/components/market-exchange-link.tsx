import { ExchangeLinkIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { getMarketExchangeUrl } from '~/lib/markets/exchange-link';
import { marketExchangeName } from '~/lib/markets/presentation';
import type { MarketLiveTicker } from '~/lib/markets/ticker-stream';

export function MarketExchangeLink({
  ticker,
}: {
  ticker: MarketLiveTicker | null | undefined;
}) {
  const language = useUiLanguage();
  const ui = useUiTranslation();
  const href = getMarketExchangeUrl(ticker);
  const label =
    href && ticker
      ? ui('markets.externalMarket', {
          exchange: marketExchangeName(ticker.exchange, language),
          symbol: ticker.base,
        })
      : ui('markets.externalMarketUnavailable');

  return (
    <Button
      nativeButton={!href}
      role={href ? 'link' : undefined}
      render={
        href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} />
        ) : undefined
      }
      disabled={!href}
      appearance="ghost"
      tone="neutral"
      iconOnly
      size="sm"
      className="shrink-0"
      aria-label={label}
      title={label}
    >
      <ExchangeLinkIcon className="size-4.5 text-muted-foreground" />
    </Button>
  );
}
