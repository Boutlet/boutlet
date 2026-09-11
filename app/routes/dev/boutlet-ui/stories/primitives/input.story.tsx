import { useState } from 'react';

import { Input, type InputProps } from '~/components/ui/primitives/input';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type InputControlSize = NonNullable<InputProps['controlSize']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: InputControlSize }[];

export function InputStory() {
  const [controlSize, setControlSize] = useState<InputControlSize>('md');
  const [name, setName] = useState('');

  return (
    <>
      <StorySection
        title="Playground"
        description="The controlled value uses Base UI's onValueChange API."
      >
        <StoryControls>
          <StorySelectControl<InputControlSize>
            label="Control size"
            options={sizeOptions}
            value={controlSize}
            onValueChange={setControlSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto w-full max-w-sm">
            <label
              htmlFor="bui-input-display-name"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Display name
            </label>
            <Input
              id="bui-input-display-name"
              controlSize={controlSize}
              value={name}
              maxLength={40}
              placeholder="Enter a display name"
              onValueChange={setName}
            />
            <p className="mt-1.5 text-right text-[11px] text-muted-foreground">
              {name.length}/40
            </p>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="States"
        description="Native attributes and Base UI Field state attributes share the same visual language."
      >
        <div className="grid gap-4 rounded-[0.875rem] border border-border bg-surface p-4 t:grid-cols-2">
          <Input aria-label="Default input" placeholder="Default" />
          <Input aria-label="Filled input" defaultValue="Filled value" />
          <Input aria-label="Invalid input" aria-invalid placeholder="Invalid" />
          <Input aria-label="Disabled input" disabled placeholder="Disabled" />
          <Input aria-label="Read-only input" readOnly defaultValue="Read-only value" />
        </div>
      </StorySection>
    </>
  );
}
