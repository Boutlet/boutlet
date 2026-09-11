import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  BoldIcon,
  Grid2X2Icon,
  ItalicIcon,
  ListIcon,
  Rows3Icon,
  StrikethroughIcon,
  UnderlineIcon,
} from 'lucide-react';
import { useState } from 'react';

import { Toggle } from '~/components/ui/primitives/toggle';
import {
  ToggleGroup,
  type ToggleGroupProps,
} from '~/components/ui/primitives/toggle-group';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../../components/component-preview';
import { StorySelectControl } from '../../components/story-select-control';

type Alignment = 'center' | 'justify' | 'left' | 'right';
type TextFormat = 'bold' | 'italic' | 'strike' | 'underline';
type ToggleGroupAppearance = NonNullable<ToggleGroupProps['appearance']>;
type ToggleGroupSize = NonNullable<ToggleGroupProps['size']>;
type ToggleGroupTone = NonNullable<ToggleGroupProps['tone']>;
type ToggleGroupAttachment = 'attached' | 'detached';

const appearanceOptions = [
  { label: 'Ghost', value: 'ghost' },
  { label: 'Soft', value: 'soft' },
  { label: 'Outline', value: 'outline' },
] as const satisfies readonly { label: string; value: ToggleGroupAppearance }[];

const sizeOptions = [
  { label: 'Extra small', value: 'xs' },
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ToggleGroupSize }[];

const toneOptions = [
  { label: 'Brand', value: 'brand' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ToggleGroupTone }[];

const attachmentOptions = [
  { label: 'Attached', value: 'attached' },
  { label: 'Detached', value: 'detached' },
] as const satisfies readonly { label: string; value: ToggleGroupAttachment }[];

export function ToggleGroupStory() {
  const [alignment, setAlignment] = useState<Alignment[]>(['left']);
  const [formats, setFormats] = useState<TextFormat[]>(['bold', 'italic']);
  const [appearance, setAppearance] = useState<ToggleGroupAppearance>('ghost');
  const [size, setSize] = useState<ToggleGroupSize>('md');
  const [tone, setTone] = useState<ToggleGroupTone>('brand');
  const [attachment, setAttachment] = useState<ToggleGroupAttachment>('attached');

  return (
    <>
      <StorySection
        title="Single selection"
        description="The group value is always a string array. Without multiple, pressing one value clears the previous value; pressing it again may leave the group empty."
      >
        <StoryControls>
          <StorySelectControl<ToggleGroupAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToggleGroupSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
          <StorySelectControl<ToggleGroupTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToggleGroupAttachment>
            label="Layout"
            options={attachmentOptions}
            value={attachment}
            onValueChange={setAttachment}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <ToggleGroup<Alignment>
              aria-label="Text alignment"
              value={alignment}
              appearance={appearance}
              size={size}
              tone={tone}
              attached={attachment === 'attached'}
              onValueChange={setAlignment}
            >
              <Toggle aria-label="Align left" value="left">
                <AlignLeftIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Align center" value="center">
                <AlignCenterIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Align right" value="right">
                <AlignRightIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Justify text" value="justify">
                <AlignJustifyIcon aria-hidden="true" />
              </Toggle>
            </ToggleGroup>
            <span className="text-xs font-semibold text-muted-foreground">
              Selected: {alignment[0] ?? 'none'}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Multiple selection"
        description="multiple allows independent pressed states while the group continues to own one typed string-array value."
      >
        <PreviewCanvas>
          <div className="mx-auto grid w-fit justify-items-center gap-4">
            <ToggleGroup<TextFormat>
              aria-label="Text formatting"
              multiple
              value={formats}
              appearance="soft"
              tone="neutral"
              onValueChange={setFormats}
            >
              <Toggle aria-label="Bold" value="bold">
                <BoldIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Italic" value="italic">
                <ItalicIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Underline" value="underline">
                <UnderlineIcon aria-hidden="true" />
              </Toggle>
              <Toggle aria-label="Strikethrough" value="strike">
                <StrikethroughIcon aria-hidden="true" />
              </Toggle>
            </ToggleGroup>
            <span className="max-w-64 text-center text-xs font-semibold text-muted-foreground">
              Active: {formats.length ? formats.join(', ') : 'none'}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Vertical navigation"
        description="Orientation changes the roving-focus arrow axis. Home and End remain available, and disabled items are skipped."
      >
        <PreviewCanvas>
          <ToggleGroup
            aria-label="Content layout"
            defaultValue={['list']}
            orientation="vertical"
            appearance="outline"
            tone="brand"
            attached={false}
          >
            <Toggle value="list">
              <ListIcon aria-hidden="true" />
              List
            </Toggle>
            <Toggle value="grid">
              <Grid2X2Icon aria-hidden="true" />
              Grid
            </Toggle>
            <Toggle value="rows">
              <Rows3Icon aria-hidden="true" />
              Rows
            </Toggle>
            <Toggle value="compact" disabled>
              Compact
            </Toggle>
          </ToggleGroup>
        </PreviewCanvas>
      </StorySection>
    </>
  );
}
