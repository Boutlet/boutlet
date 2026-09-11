import { MinusIcon, PlusIcon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components/ui/primitives/button';
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  type ProgressProps,
  ProgressTrack,
  ProgressValue,
} from '~/components/ui/primitives/progress';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ProgressSize = NonNullable<ProgressProps['size']>;
type ProgressTone = NonNullable<ProgressProps['tone']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ProgressSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Warning', value: 'warning' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ProgressTone }[];

const progressStep = 16;

export function ProgressStory() {
  const [value, setValue] = useState(48);
  const [size, setSize] = useState<ProgressSize>('md');
  const [tone, setTone] = useState<ProgressTone>('brand');

  return (
    <>
      <StorySection
        title="Task completion"
        description="Adjust the task value to inspect the progressing and complete states, formatting, size, tone, and indicator transition."
      >
        <StoryControls>
          <StorySelectControl<ProgressSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ProgressTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-5">
            <Progress value={value} size={size} tone={tone}>
              <ProgressLabel>Export account data</ProgressLabel>
              <ProgressValue />
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                appearance="ghost"
                tone="neutral"
                size="sm"
                disabled={value === 0}
                onClick={() => setValue(0)}
              >
                <RotateCcwIcon aria-hidden="true" />
                Reset
              </Button>
              <Button
                type="button"
                appearance="soft"
                tone="neutral"
                size="sm"
                disabled={value === 0}
                onClick={() => setValue((current) => Math.max(0, current - progressStep))}
              >
                <MinusIcon aria-hidden="true" />
                Rewind
              </Button>
              <Button
                type="button"
                appearance="soft"
                tone="brand"
                size="sm"
                disabled={value === 100}
                onClick={() =>
                  setValue((current) => Math.min(100, current + progressStep))
                }
              >
                <PlusIcon aria-hidden="true" />
                Advance
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Progress lifecycle"
        description="A null value is indeterminate, a finite value below max is progressing, and max marks the task complete. Reduced-motion preferences replace the travelling indicator with a static fill."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-7">
            <Progress value={null} tone="neutral">
              <ProgressLabel>Preparing secure archive</ProgressLabel>
              <ProgressValue>
                {(_, currentValue) =>
                  currentValue === null ? 'Preparing…' : `${currentValue}%`
                }
              </ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <Progress value={63} tone="brand">
              <ProgressLabel>Uploading assets</ProgressLabel>
              <ProgressValue />
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>

            <Progress value={100} tone="brand">
              <ProgressLabel>Import complete</ProgressLabel>
              <ProgressValue>{() => 'Complete'}</ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Custom range and value text"
        description="The visual range, visible text, locale formatting, and screen-reader value text can be tailored independently."
      >
        <PreviewCanvas>
          <div className="mx-auto w-full max-w-md">
            <Progress
              value={4}
              min={0}
              max={7}
              size="lg"
              tone="neutral"
              locale="en-US"
              format={{ maximumFractionDigits: 0 }}
              getAriaValueText={(_, currentValue) =>
                `${currentValue} of 7 files processed`
              }
            >
              <ProgressLabel>Processing documents</ProgressLabel>
              <ProgressValue>
                {(_, currentValue) => `${currentValue ?? 0} / 7 files`}
              </ProgressValue>
              <ProgressTrack>
                <ProgressIndicator />
              </ProgressTrack>
            </Progress>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
