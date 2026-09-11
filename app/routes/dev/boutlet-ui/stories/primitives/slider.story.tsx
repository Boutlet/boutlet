import { useState } from 'react';

import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderLabel,
  type SliderProps,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from '~/components/ui/primitives/slider';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type SliderSize = NonNullable<SliderProps<number>['size']>;
type SliderTone = NonNullable<SliderProps<number>['tone']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: SliderSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Warning', value: 'warning' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: SliderTone }[];

export function SliderStory() {
  const [volume, setVolume] = useState(42);
  const [range, setRange] = useState<[number, number]>([20, 72]);
  const [size, setSize] = useState<SliderSize>('md');
  const [tone, setTone] = useState<SliderTone>('brand');
  const [commitReason, setCommitReason] = useState('none');

  return (
    <>
      <StorySection
        title="Single value"
        description="Drag the thumb or use the arrow, Page Up, and Page Down keys. Commit events fire after an interaction finishes."
      >
        <StoryControls>
          <StorySelectControl<SliderSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<SliderTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <Slider
            name="volume"
            value={volume}
            size={size}
            tone={tone}
            onValueChange={setVolume}
            onValueCommitted={(_, details) => setCommitReason(details.reason)}
            className="mx-auto max-w-md"
          >
            <SliderLabel>Notification volume</SliderLabel>
            <SliderValue />
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
                <SliderThumb />
              </SliderTrack>
            </SliderControl>
          </Slider>

          <p className="mx-auto mt-4 max-w-md text-right text-xs text-muted-foreground">
            Last commit:{' '}
            <span className="font-semibold text-foreground">{commitReason}</span>
          </p>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Range value"
        description="Each value has an explicit thumb index for stable server rendering and its own accessible name."
      >
        <PreviewCanvas>
          <Slider
            value={range}
            min={0}
            max={100}
            minStepsBetweenValues={5}
            thumbAlignment="edge"
            size={size}
            tone={tone}
            onValueChange={setRange}
            className="mx-auto max-w-md"
          >
            <SliderLabel>Portfolio allocation range</SliderLabel>
            <SliderValue>{(formattedValues) => formattedValues.join(' – ')}</SliderValue>
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
                <SliderThumb index={0} aria-label="Minimum allocation" />
                <SliderThumb index={1} aria-label="Maximum allocation" />
              </SliderTrack>
            </SliderControl>
          </Slider>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
