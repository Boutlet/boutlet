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
} from '~/components-v2/ui/primitives/select';

import { PreviewCanvas, StorySection } from '../components/component-preview';

const densityOptions = [
  { label: 'Comfortable', value: 'comfortable' },
  { label: 'Compact', value: 'compact' },
  { label: 'Spacious', value: 'spacious' },
] as const;

type Density = (typeof densityOptions)[number]['value'];

export function SelectStory() {
  const [density, setDensity] = useState<Density | null>(null);

  return (
    <StorySection
      title="Interactive example"
      description="The popup uses the complete Portal, Positioner, Popup, List, and Item anatomy."
    >
      <PreviewCanvas>
        <div className="mx-auto w-full max-w-64">
          <Select<Density>
            items={densityOptions}
            value={density}
            onValueChange={setDensity}
          >
            <SelectLabel>Interface density</SelectLabel>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a density" />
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
                      <SelectItemText>Unavailable option</SelectItemText>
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
