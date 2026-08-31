import { MinusIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '~/components-v2/ui/primitives/button';
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  type MeterProps,
  MeterTrack,
  MeterValue,
} from '~/components-v2/ui/primitives/meter';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type MeterSize = NonNullable<MeterProps['size']>;
type MeterTone = NonNullable<MeterProps['tone']>;

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: MeterSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Warning', value: 'warning' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: MeterTone }[];

const storageMaximum = 128;
const storageStep = 12;

export function MeterStory() {
  const [storageUsed, setStorageUsed] = useState(68);
  const [size, setSize] = useState<MeterSize>('md');
  const [tone, setTone] = useState<MeterTone>('brand');

  return (
    <>
      <StorySection
        title="Measured value"
        description="Meter is read-only. The controls only change its value so the indicator transition, formatting, size, and tone can be inspected."
      >
        <StoryControls>
          <StorySelectControl<MeterSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<MeterTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-5">
            <Meter
              value={storageUsed}
              max={storageMaximum}
              size={size}
              tone={tone}
              getAriaValueText={(_, value) =>
                `${value} of ${storageMaximum} gigabytes used`
              }
            >
              <MeterLabel>Storage used</MeterLabel>
              <MeterValue>
                {(formattedValue) => `${formattedValue} / ${storageMaximum} GB`}
              </MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                appearance="soft"
                tone="neutral"
                size="sm"
                disabled={storageUsed === 0}
                onClick={() =>
                  setStorageUsed((value) => Math.max(0, value - storageStep))
                }
              >
                <MinusIcon aria-hidden="true" />
                Release
              </Button>
              <Button
                appearance="soft"
                tone="brand"
                size="sm"
                disabled={storageUsed === storageMaximum}
                onClick={() =>
                  setStorageUsed((value) => Math.min(storageMaximum, value + storageStep))
                }
              >
                <PlusIcon aria-hidden="true" />
                Use storage
              </Button>
            </div>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Formatting and semantic tones"
        description="The value range and number formatting remain independent from the visual tone chosen by product logic."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-full max-w-md gap-7">
            <Meter value={0.72} max={1} tone="brand" format={{ style: 'percent' }}>
              <MeterLabel>Portfolio diversification</MeterLabel>
              <MeterValue />
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <Meter value={45} tone="neutral">
              <MeterLabel>Available liquidity</MeterLabel>
              <MeterValue>{(formattedValue) => `${formattedValue}%`}</MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>

            <Meter
              value={86}
              tone="danger"
              getAriaValueText={(formattedValue) =>
                `${formattedValue} out of 100 risk exposure`
              }
            >
              <MeterLabel>Risk exposure</MeterLabel>
              <MeterValue>{(formattedValue) => `${formattedValue} / 100`}</MeterValue>
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
