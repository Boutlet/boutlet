import { useState } from 'react';

import { Button, type ButtonProps } from '~/components/ui/primitives/button';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ButtonAppearance = NonNullable<ButtonProps['appearance']>;
type ButtonTone = NonNullable<ButtonProps['tone']>;

const appearanceOptions = [
  { label: 'Solid', value: 'solid' },
  { label: 'Soft', value: 'soft' },
  { label: 'Outline', value: 'outline' },
  { label: 'Ghost', value: 'ghost' },
] as const satisfies readonly { label: string; value: ButtonAppearance }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ButtonTone }[];

export function ButtonStory() {
  const [appearance, setAppearance] = useState<ButtonAppearance>('solid');
  const [tone, setTone] = useState<ButtonTone>('brand');

  return (
    <>
      <StorySection
        title="Playground"
        description="Change the public variant props and inspect the resulting component."
      >
        <StoryControls>
          <StorySelectControl<ButtonAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ButtonTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="flex min-h-28 items-center justify-center">
            <Button appearance={appearance} tone={tone}>
              Continue
            </Button>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="States"
        description="Disabled and loading behavior use the same selected appearance and tone."
      >
        <div className="flex flex-wrap gap-3 rounded-[0.875rem] border border-border bg-surface p-4">
          <Button appearance={appearance} tone={tone}>
            Default
          </Button>
          <Button appearance={appearance} tone={tone} disabled>
            Disabled
          </Button>
          <Button appearance={appearance} tone={tone} loading>
            Loading
          </Button>
        </div>
      </StorySection>
    </>
  );
}
