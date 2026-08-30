import {
  BoldIcon,
  CopyIcon,
  EllipsisIcon,
  InfoIcon,
  ItalicIcon,
  LinkIcon,
  Redo2Icon,
  SearchIcon,
  SettingsIcon,
  UnderlineIcon,
  Undo2Icon,
} from 'lucide-react';
import { useState } from 'react';

import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components-v2/ui/primitives/menu';
import { Toggle } from '~/components-v2/ui/primitives/toggle';
import { ToggleGroup } from '~/components-v2/ui/primitives/toggle-group';
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  type ToolbarProps,
  ToolbarSeparator,
} from '~/components-v2/ui/primitives/toolbar';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components-v2/ui/primitives/tooltip';

import {
  PreviewCanvas,
  StoryControls,
  StorySection,
} from '../components/component-preview';
import { StorySelectControl } from '../components/story-select-control';

type TextFormat = 'bold' | 'italic' | 'underline';
type ToolbarAppearance = NonNullable<ToolbarProps['appearance']>;
type ToolbarSize = NonNullable<ToolbarProps['size']>;
type ToolbarTone = NonNullable<ToolbarProps['tone']>;

const appearanceOptions = [
  { label: 'Raised', value: 'raised' },
  { label: 'Soft', value: 'soft' },
  { label: 'Plain', value: 'plain' },
] as const satisfies readonly { label: string; value: ToolbarAppearance }[];

const sizeOptions = [
  { label: 'Small', value: 'sm' },
  { label: 'Medium', value: 'md' },
  { label: 'Large', value: 'lg' },
] as const satisfies readonly { label: string; value: ToolbarSize }[];

const toneOptions = [
  { label: 'Neutral', value: 'neutral' },
  { label: 'Brand', value: 'brand' },
  { label: 'Danger', value: 'danger' },
] as const satisfies readonly { label: string; value: ToolbarTone }[];

export function ToolbarStory() {
  const [appearance, setAppearance] = useState<ToolbarAppearance>('raised');
  const [size, setSize] = useState<ToolbarSize>('md');
  const [tone, setTone] = useState<ToolbarTone>('brand');
  const [formats, setFormats] = useState<TextFormat[]>(['bold']);
  const [status, setStatus] = useState('No action selected');

  return (
    <TooltipProvider>
      <StorySection
        title="Formatting toolbar"
        description="Arrow keys move through buttons, toggles, and popup triggers as one composite. Root size and tone flow into the toolbar controls."
      >
        <StoryControls>
          <StorySelectControl<ToolbarAppearance>
            label="Appearance"
            options={appearanceOptions}
            value={appearance}
            onValueChange={setAppearance}
          />
          <StorySelectControl<ToolbarTone>
            label="Tone"
            options={toneOptions}
            value={tone}
            onValueChange={setTone}
          />
          <StorySelectControl<ToolbarSize>
            label="Size"
            options={sizeOptions}
            value={size}
            onValueChange={setSize}
          />
        </StoryControls>

        <PreviewCanvas>
          <div className="mx-auto grid max-w-full justify-items-center gap-4">
            <Toolbar
              aria-label="Post formatting"
              appearance={appearance}
              size={size}
              tone={tone}
            >
              <ToolbarGroup aria-label="History">
                <ToolbarButton
                  aria-label="Undo"
                  onClick={() => setStatus('Undo selected')}
                >
                  <Undo2Icon aria-hidden="true" />
                </ToolbarButton>
                <ToolbarButton
                  aria-label="Redo"
                  onClick={() => setStatus('Redo selected')}
                >
                  <Redo2Icon aria-hidden="true" />
                </ToolbarButton>
              </ToolbarGroup>

              <ToolbarSeparator />

              <ToggleGroup<TextFormat>
                aria-label="Text formatting"
                multiple
                attached={false}
                value={formats}
                onValueChange={setFormats}
              >
                <Tooltip>
                  <TooltipTrigger
                    aria-label="Bold"
                    render={<ToolbarButton render={<Toggle value="bold" />} />}
                  >
                    <BoldIcon aria-hidden="true" />
                  </TooltipTrigger>
                  <TooltipContent>Bold</TooltipContent>
                </Tooltip>
                <ToolbarButton aria-label="Italic" render={<Toggle value="italic" />}>
                  <ItalicIcon aria-hidden="true" />
                </ToolbarButton>
                <ToolbarButton
                  aria-label="Underline"
                  render={<Toggle value="underline" />}
                >
                  <UnderlineIcon aria-hidden="true" />
                </ToolbarButton>
              </ToggleGroup>

              <ToolbarSeparator />

              <Menu>
                <ToolbarButton
                  aria-label="More formatting actions"
                  render={<MenuTrigger appearance="unstyled" />}
                >
                  <EllipsisIcon aria-hidden="true" />
                </ToolbarButton>
                <MenuPortal>
                  <MenuPositioner align="end" sideOffset={8}>
                    <MenuPopup>
                      <MenuItem onClick={() => setStatus('Link inserted')}>
                        <LinkIcon aria-hidden="true" />
                        Insert link
                      </MenuItem>
                      <MenuItem onClick={() => setStatus('Formatting copied')}>
                        <CopyIcon aria-hidden="true" />
                        Copy formatting
                      </MenuItem>
                    </MenuPopup>
                  </MenuPositioner>
                </MenuPortal>
              </Menu>
            </Toolbar>

            <span className="text-xs font-semibold text-muted-foreground">
              Active: {formats.length ? formats.join(', ') : 'none'} · {status}
            </span>
          </div>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Input and link composition"
        description="A horizontal toolbar should contain at most one text input and place it last because its arrow keys move the insertion cursor."
      >
        <PreviewCanvas>
          <Toolbar aria-label="Market utilities" appearance="soft" tone="neutral">
            <ToolbarGroup aria-label="Utilities">
              <Tooltip>
                <TooltipTrigger
                  aria-label="Market information"
                  render={<ToolbarButton />}
                >
                  <InfoIcon aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent>Market information</TooltipContent>
              </Tooltip>
              <ToolbarButton
                aria-label="Settings"
                onClick={() => setStatus('Settings selected')}
              >
                <SettingsIcon aria-hidden="true" />
              </ToolbarButton>
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarLink href="#toolbar-guidance" appearance="ghost">
              Guide
            </ToolbarLink>
            <ToolbarSeparator />
            <span className="relative">
              <SearchIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 z-1 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <ToolbarInput
                aria-label="Filter markets"
                className="w-40 pl-8"
                placeholder="Filter markets"
              />
            </span>
          </Toolbar>
        </PreviewCanvas>
      </StorySection>

      <StorySection
        title="Vertical and disabled groups"
        description="Vertical orientation changes the navigation axis and separator direction. Disabled items remain focusable by default so their presence can still be discovered."
      >
        <PreviewCanvas>
          <Toolbar
            aria-label="Editor tools"
            orientation="vertical"
            appearance="raised"
            size="sm"
            tone="brand"
          >
            <ToolbarButton onClick={() => setStatus('Details selected')}>
              <InfoIcon aria-hidden="true" />
              Details
            </ToolbarButton>
            <ToolbarSeparator />
            <ToolbarGroup aria-label="Unavailable tools" disabled>
              <ToolbarButton>
                <LinkIcon aria-hidden="true" />
                Link
              </ToolbarButton>
              <ToolbarButton>
                <CopyIcon aria-hidden="true" />
                Duplicate
              </ToolbarButton>
            </ToolbarGroup>
          </Toolbar>
        </PreviewCanvas>
      </StorySection>
    </TooltipProvider>
  );
}
