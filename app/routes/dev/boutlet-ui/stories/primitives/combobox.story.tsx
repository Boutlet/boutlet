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
} from '~/components/ui/primitives/combobox';
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

type Market = {
  label: string;
  value: string;
  kind: string;
};

const markets: Market[] = [
  { label: '비트코인', value: 'btc', kind: '가상자산' },
  { label: '이더리움', value: 'eth', kind: '가상자산' },
  { label: 'S&P 500', value: 'spx', kind: '지수' },
  { label: '나스닥 100', value: 'ndx', kind: '지수' },
  { label: '금', value: 'xau', kind: '원자재' },
  { label: '미국 달러 지수', value: 'dxy', kind: '통화' },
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
          <ComboboxEmpty>일치하는 시장이 없습니다.</ComboboxEmpty>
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
        title="검색 후 선택"
        description="입력한 검색어로 항목을 좁힙니다. 이미 선택한 항목은 검색 중에도 선택 상태를 유지합니다."
      >
        <PreviewCanvas>
          <Field name="market" className="mx-auto max-w-sm">
            <FieldLabel>주요 시장</FieldLabel>

            <Combobox<Market> items={markets} value={market} onValueChange={setMarket}>
              <ComboboxInputGroup>
                <SearchIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <ComboboxInput className="pl-9" placeholder="시장 검색" />
                <ComboboxClear aria-label="선택한 시장 지우기" />
                <ComboboxTrigger aria-label="시장 목록 보기" />
              </ComboboxInputGroup>

              <MarketPopup />
            </Combobox>

            <FieldDescription>
              선택한 값: {market ? `${market.label} (${market.value})` : '없음'}
            </FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="여러 항목 선택"
        description="선택한 항목을 칩으로 표시하고 개별 삭제할 수 있습니다. 안쪽 입력창에서는 나머지 항목을 검색합니다."
      >
        <PreviewCanvas>
          <Field name="watchlist" className="mx-auto max-w-md">
            <FieldLabel>관심 시장</FieldLabel>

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
                              aria-label={`선택 해제: ${selectedMarket.label}`}
                            />
                          </ComboboxChip>
                        ))}
                        <ComboboxInput
                          appearance="embedded"
                          placeholder={value.length === 0 ? '시장 추가' : ''}
                        />
                      </>
                    )}
                  </ComboboxValue>
                </ComboboxChips>
              </ComboboxInputGroup>

              <MarketPopup />
            </Combobox>

            <FieldDescription>
              Backspace 키나 각 칩의 삭제 버튼으로 선택한 항목을 제거할 수 있습니다.
            </FieldDescription>
          </Field>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
