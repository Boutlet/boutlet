import { SearchIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Combobox,
  ComboboxArrow,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxClear,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxTrigger,
  ComboboxValue,
} from '~/components-v2/ui/primitives/combobox';
import { Field, FieldDescription, FieldLabel } from '~/components-v2/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../components/component-preview';

type Market = {
  label: string;
  value: string;
  kind: string;
};

const markets: Market[] = [
  { label: 'Bitcoin', value: 'btc', kind: 'Crypto' },
  { label: 'Ethereum', value: 'eth', kind: 'Crypto' },
  { label: 'S&P 500', value: 'spx', kind: 'Index' },
  { label: 'Nasdaq 100', value: 'ndx', kind: 'Index' },
  { label: 'Gold', value: 'xau', kind: 'Commodity' },
  { label: 'US Dollar Index', value: 'dxy', kind: 'Currency' },
];

function MarketItem({ market }: { market: Market }) {
  return (
    <ComboboxItem value={market}>
      <span className="min-w-0 flex-1 truncate font-medium">{market.label}</span>
      <span className="mr-5 rounded-full bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
        {market.kind}
      </span>
      <ComboboxItemIndicator />
    </ComboboxItem>
  );
}

function MarketPopup() {
  return (
    <ComboboxPortal>
      <ComboboxPositioner sideOffset={6}>
        <ComboboxPopup>
          <ComboboxArrow />
          <ComboboxEmpty>No markets found.</ComboboxEmpty>
          <ComboboxList>
            {(market: Market) => <MarketItem key={market.value} market={market} />}
          </ComboboxList>
        </ComboboxPopup>
      </ComboboxPositioner>
    </ComboboxPortal>
  );
}

export function ComboboxStory() {
  const [market, setMarket] = useState<Market | null>(markets[0]);

  return (
    <>
      <StorySection
        title="Filterable selection"
        description="Typing filters a predefined collection while the accepted item remains the selected value."
      >
        <PreviewCanvas>
          <Field name="market" className="mx-auto max-w-sm">
            <FieldLabel>Primary market</FieldLabel>

            <Combobox<Market> items={markets} value={market} onValueChange={setMarket}>
              <ComboboxInputGroup>
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <ComboboxInput className="pl-9" placeholder="Search markets" />
                <ComboboxClear aria-label="Clear selected market" />
                <ComboboxTrigger aria-label="Show markets" />
              </ComboboxInputGroup>

              <MarketPopup />
            </Combobox>

            <FieldDescription>
              Selected value: {market ? `${market.label} (${market.value})` : 'none'}
            </FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Multiple selection"
        description="Chips keep every selected object visible and removable while the embedded input filters the remaining items."
      >
        <PreviewCanvas>
          <Field name="watchlist" className="mx-auto max-w-md">
            <FieldLabel>Watchlist markets</FieldLabel>

            <Combobox<Market, true>
              items={markets}
              multiple
              defaultValue={[markets[0], markets[1]]}
            >
              <ComboboxInputGroup>
                <ComboboxChips>
                  <ComboboxValue>
                    {(value: Market[]) => (
                      <>
                        {value.map((selectedMarket) => (
                          <ComboboxChip
                            key={selectedMarket.value}
                            aria-label={selectedMarket.label}
                          >
                            <span className="max-w-32 truncate">
                              {selectedMarket.label}
                            </span>
                            <ComboboxChipRemove
                              aria-label={`Remove ${selectedMarket.label}`}
                            />
                          </ComboboxChip>
                        ))}
                        <ComboboxInput
                          appearance="embedded"
                          placeholder={value.length === 0 ? 'Add a market' : ''}
                        />
                      </>
                    )}
                  </ComboboxValue>
                </ComboboxChips>
              </ComboboxInputGroup>

              <MarketPopup />
            </Combobox>

            <FieldDescription>
              Use Backspace or each chip’s remove button to update the selection.
            </FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
