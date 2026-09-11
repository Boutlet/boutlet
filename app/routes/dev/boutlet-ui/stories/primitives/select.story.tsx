import { useState } from 'react';

import {
  Select,
  SelectArrow,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/primitives/select';

import { PreviewCanvas, StorySection } from '../../components/component-preview';

const densityOptions = [
  { label: '기본 간격', value: 'comfortable' },
  { label: '좁은 간격', value: 'compact' },
  { label: '넓은 간격', value: 'spacious' },
] as const;

type Density = (typeof densityOptions)[number]['value'];

export function SelectStory() {
  const [density, setDensity] = useState<Density | null>(null);

  return (
    <StorySection
      title="동작 예시"
      description="Portal, Positioner, Popup, List, Item을 조합한 팝업 예시입니다."
    >
      <PreviewCanvas>
        <div className="mx-auto w-full max-w-64">
          <Select<Density>
            items={densityOptions}
            value={density}
            onValueChange={setDensity}
          >
            <SelectLabel>화면 간격</SelectLabel>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="간격을 선택하세요" />
            </SelectTrigger>
            <SelectPortal>
              <SelectPositioner alignItemWithTrigger={false} sideOffset={8}>
                <SelectPopup>
                  <SelectScrollUpArrow />
                  <SelectArrow />
                  <SelectList>
                    {densityOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        <SelectItemText>{option.label}</SelectItemText>
                        <SelectItemIndicator />
                      </SelectItem>
                    ))}
                    <SelectItem value="unavailable" disabled>
                      <SelectItemText>선택할 수 없는 항목</SelectItemText>
                      <SelectItemIndicator />
                    </SelectItem>
                  </SelectList>
                  <SelectScrollDownArrow />
                </SelectPopup>
              </SelectPositioner>
            </SelectPortal>
          </Select>
        </div>
      </PreviewCanvas>
    </StorySection>
  );
}
