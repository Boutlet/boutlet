import { Star } from 'lucide-react';

import { Avatar } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import {
  Select,
  SelectItem,
  SelectItemText,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';
import { toast } from '~/components/ui/primitives/toast';
import { SvgRenderer } from '~/components/ui/svg-renderer';
import { useCurrency } from '~/hooks/use-currency';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { marketExchangeName } from '~/lib/markets/presentation';
import { MARKET_VENUES } from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import { orderMarketVenues } from '~/lib/markets/venue-priority';
import type { CryptoAsset } from '~/lib/warehouse/types/markets/warehouse-crypto.types';

export function MarketSelect({
  value,
  label,
  options,
  onChange,
}: {
  value: string;
  label: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}
    >
      <SelectTrigger size="sm" aria-label={label} className="max-w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectPortal>
        <SelectPositioner sideOffset={6} align="end" alignItemWithTrigger={false}>
          <SelectPopup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <SelectItemText>{option.label}</SelectItemText>
              </SelectItem>
            ))}
          </SelectPopup>
        </SelectPositioner>
      </SelectPortal>
    </Select>
  );
}
export function MarketVenueSelect({
  venue,
  onChange,
  venues = MARKET_VENUES,
}: {
  venue: MarketVenue;
  onChange: (venue: MarketVenue) => void;
  venues?: MarketVenue[];
}) {
  const language = useUiLanguage();
  const [currency] = useCurrency();
  const orderedVenues = orderMarketVenues(venues, currency);
  const ui = useUiTranslation();
  return (
    <MarketSelect
      label={ui('markets.referenceMarket')}
      value={`${venue.exchange}:${venue.quote}`}
      options={orderedVenues.map((item) => ({
        value: `${item.exchange}:${item.quote}`,
        label: `${marketExchangeName(item.exchange, language)} · ${item.quote}`,
      }))}
      onChange={(value) => {
        const selected = venues.find(
          (item) => `${item.exchange}:${item.quote}` === value,
        );
        if (selected) onChange(selected);
      }}
    />
  );
}
export function MarketAssetLogo({
  asset,
  large = false,
}: {
  asset: CryptoAsset;
  large?: boolean;
}) {
  const fallback = (
    <Avatar
      src={asset.logo?.small || asset.logo?.medium || undefined}
      alt=""
      aria-hidden="true"
      size={large ? 'xl' : 'lg'}
      className={large ? 'size-14 shrink-0' : 'size-10 shrink-0'}
      fallback={asset.symbol.slice(0, 2)}
    />
  );
  return asset.logoSvg ? (
    <SvgRenderer
      svg={asset.logoSvg}
      className={
        large ? 'size-14 shrink-0 rounded-full' : 'size-10 shrink-0 rounded-full'
      }
      fallback={fallback}
    />
  ) : (
    fallback
  );
}
export function MarketWatchButton({
  symbol,
  active,
  toggle,
}: {
  symbol: string;
  active: boolean;
  toggle: (symbol: string) => boolean;
}) {
  const ui = useUiTranslation();
  return (
    <Button
      type="button"
      appearance="ghost"
      tone="neutral"
      iconOnly
      size="sm"
      aria-pressed={active}
      aria-label={ui(active ? 'markets.removeWatchlist' : 'markets.addWatchlist', {
        symbol,
      })}
      onClick={() => {
        if (!toggle(symbol))
          toast.add({ type: 'warning', description: ui('markets.watchlistLimit') });
      }}
    >
      <Star
        aria-hidden="true"
        className={
          active
            ? 'size-4.5 fill-brand text-brand-text'
            : 'size-4.5 text-muted-foreground'
        }
        strokeWidth={1.75}
      />
    </Button>
  );
}
export function MarketError({ retry }: { retry: () => void }) {
  const ui = useUiTranslation();
  return (
    <div
      role="alert"
      className="space-y-3 py-10 text-center text-sm text-muted-foreground"
    >
      <p>{ui('markets.loadError')}</p>
      <Button size="sm" appearance="outline" tone="neutral" onClick={retry}>
        {ui('markets.retry')}
      </Button>
    </div>
  );
}
