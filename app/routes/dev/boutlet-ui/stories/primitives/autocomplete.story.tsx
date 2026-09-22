import { SearchIcon } from 'lucide-react';
import { useState } from 'react';

import {
  Autocomplete,
  AutocompleteArrow,
  AutocompleteClear,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteTrigger,
  AutocompleteValue,
} from '~/components/ui/primitives/autocomplete';
import { Field, FieldDescription, FieldLabel } from '~/components/ui/primitives/field';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

type ComponentOption = {
  name: string;
  category: string;
};

const componentOptions: ComponentOption[] = [
  { name: 'Accordion', category: '펼치기' },
  { name: 'Autocomplete', category: '입력' },
  { name: 'Button', category: '동작' },
  { name: 'Combobox', category: '입력' },
  { name: 'Field', category: '폼' },
  { name: 'Fieldset', category: '폼' },
  { name: 'Input', category: '입력' },
  { name: 'Number Field', category: '입력' },
  { name: 'Select', category: '입력' },
  { name: 'Separator', category: '배치' },
];

export function AutocompleteStory() {
  const [query, setQuery] = useState('');

  return (
    <StorySection
      title="자동 완성 제안"
      description="원하는 값을 직접 입력하거나, 마우스와 키보드로 검색 결과에서 컴포넌트를 선택해 보세요."
    >
      <PreviewCanvas>
        <Field name="component-search" className="mx-auto max-w-sm">
          <FieldLabel>컴포넌트 찾기</FieldLabel>

          <Autocomplete
            items={componentOptions}
            value={query}
            itemToStringValue={(item) => item.name}
            openOnInputClick
            onValueChange={setQuery}
          >
            <AutocompleteInputGroup>
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 z-1 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <AutocompleteInput className="pl-9" placeholder="예: Field" />
              <AutocompleteClear aria-label="검색어 지우기" />
              <AutocompleteTrigger aria-label="추천 항목 보기" />
            </AutocompleteInputGroup>

            <AutocompletePortal>
              <AutocompletePositioner sideOffset={6}>
                <AutocompletePopup>
                  <AutocompleteArrow />
                  <AutocompleteEmpty>일치하는 컴포넌트가 없습니다.</AutocompleteEmpty>
                  <AutocompleteList>
                    {(item: ComponentOption) => (
                      <AutocompleteItem key={item.name} value={item}>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {item.name}
                        </span>
                        <span className="rounded-full bg-neutral-soft px-2 py-0.5 text-[10px] font-semibold text-neutral-text">
                          {item.category}
                        </span>
                      </AutocompleteItem>
                    )}
                  </AutocompleteList>
                </AutocompletePopup>
              </AutocompletePositioner>
            </AutocompletePortal>

            <AutocompleteValue>
              {(value) => (
                <FieldDescription>
                  입력한 값: {value || '없음'} · 추천 항목을 골라도 별도의 선택 상태를
                  만들지 않습니다.
                </FieldDescription>
              )}
            </AutocompleteValue>
          </Autocomplete>
        </Field>
      </PreviewCanvas>
    </StorySection>
  );
}
