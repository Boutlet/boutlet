import { BellIcon, BookmarkIcon, HeartIcon } from 'lucide-react';
import { useState } from 'react';

import { Toggle, type ToggleProps } from '~/components/ui/primitives/toggle';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type ToggleAppearance = NonNullable<ToggleProps['appearance']>;
type ToggleSize = NonNullable<ToggleProps['size']>;
type ToggleTone = NonNullable<ToggleProps['tone']>;

const appearanceOptions = [
  { label: 'Ghost', value: 'ghost' },
  { label: 'Soft', value: 'soft' },
  { label: 'Outline', value: 'outline' },
] as const satisfies readonly { label: string; value: ToggleAppearance }[];

const sizeOptions = [
  { label: 'Extra small', value: 'xs' },
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ToggleSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ToggleTone }[];

export function ToggleStory() {
  const [pressed, setPressed] = useState(false);
  const [appearance, setAppearance] = useState<ToggleAppearance>('ghost');
  const [size, setSize] = useState<ToggleSize>('md');
  const [tone, setTone] = useState<ToggleTone>('brand');
  const [status, setStatus] = useState('Not favorited');

  return (
    <>
      <StorySection
        title="Controlled two-state button"
        description="Toggle exposes a boolean pressed state and aria-pressed. Its render function can replace the visual content from the current Base UI state."
      >
        <StoryControls>
          <StorySelectControl<ToggleAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToggleSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ToggleTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <Toggle
              aria-label="Favorite market"
              pressed={pressed}
              appearance={appearance}
              size={size}
              tone={tone}
              onPressedChange={(nextPressed, details) => {
                setPressed(nextPressed);
                setStatus(
                  `${nextPressed ? 'Favorited' : 'Not favorited'} · ${details.reason}`,
                );
              }}
              render={(buttonProps, state) => (
                <button type="button" {...buttonProps}>
                  <HeartIcon
                    aria-hidden="true"
                    fill={state.pressed ? 'currentColor' : 'none'}
                  />
                  Favorite
                </button>
              )}
            />
            <span
              aria-live="polite"
              className="text-xs font-semibold text-muted-foreground"
            >
              {status}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Appearance and state"
        description="Icon-only toggles need an accessible label. Pressed styling remains distinct across ghost, soft, and outline appearances."
      >
        <PreviewCanvas>
          <div className="mx-auto grid gap-6">
            {appearanceOptions.map((option) => (
              <div key={option.value} className="flex items-center justify-center gap-3">
                <span className="w-14 text-right text-xs font-semibold text-muted-foreground">
                  {option.label}
                </span>
                <Toggle
                  aria-label={`Bookmark with ${option.label} appearance`}
                  appearance={option.value}
                  tone="brand"
                >
                  <BookmarkIcon aria-hidden="true" />
                </Toggle>
                <Toggle
                  aria-label={`Pressed bookmark with ${option.label} appearance`}
                  appearance={option.value}
                  tone="brand"
                  defaultPressed
                >
                  <BookmarkIcon aria-hidden="true" fill="currentColor" />
                </Toggle>
                <Toggle
                  aria-label={`Disabled notification with ${option.label} appearance`}
                  appearance={option.value}
                  tone="neutral"
                  disabled
                >
                  <BellIcon aria-hidden="true" />
                </Toggle>
              </div>
            ))}
          </div>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
