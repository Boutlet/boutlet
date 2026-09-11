import type { ComponentType } from 'react';

import { postComponentGroup } from './post-catalog';
import { AccordionStory } from './stories/accordion.story';
import { AlertDialogStory } from './stories/alert-dialog.story';
import { AutocompleteStory } from './stories/autocomplete.story';
import { AvatarStory } from './stories/avatar.story';
import { ButtonStory } from './stories/button.story';
import { CheckboxStory } from './stories/checkbox.story';
import { CheckboxGroupStory } from './stories/checkbox-group.story';
import { CollapsibleStory } from './stories/collapsible.story';
import { ComboboxStory } from './stories/combobox.story';
import { DialogStory } from './stories/dialog.story';
import { DrawerStory } from './stories/drawer.story';
import { FieldStory } from './stories/field.story';
import { FieldsetStory } from './stories/fieldset.story';
import { FormStory } from './stories/form.story';
import { InputStory } from './stories/input.story';
import { MenuStory } from './stories/menu.story';
import { MeterStory } from './stories/meter.story';
import { NumberFieldStory } from './stories/number-field.story';
import { OTPFieldStory } from './stories/otp-field.story';
import { PopoverStory } from './stories/popover.story';
import { PreviewCardStory } from './stories/preview-card.story';
import { ProgressStory } from './stories/progress.story';
import { RadioStory } from './stories/radio.story';
import { ScrollAreaStory } from './stories/scroll-area.story';
import { SelectStory } from './stories/select.story';
import { SeparatorStory } from './stories/separator.story';
import { SkeletonStory } from './stories/skeleton.story';
import { SliderStory } from './stories/slider.story';
import { SwitchStory } from './stories/switch.story';
import { TabsStory } from './stories/tabs.story';
import { TextAreaStory } from './stories/text-area.story';
import { ToastStory } from './stories/toast.story';
import { ToggleStory } from './stories/toggle.story';
import { ToggleGroupStory } from './stories/toggle-group.story';
import { ToolbarStory } from './stories/toolbar.story';
import { TooltipStory } from './stories/tooltip.story';

export type ComponentStoryDefinition = {
  id: string;
  label: string;
  description: string;
  Story: ComponentType;
};

export type ComponentGroupDefinition = {
  id: string;
  label: string;
  stories: readonly ComponentStoryDefinition[];
};

export const componentCatalog = [
  {
    id: 'primitives',
    label: 'Primitives',
    stories: [
      {
        id: 'accordion',
        label: 'Accordion',
        description: 'A vertically stacked set of interactive headings and panels.',
        Story: AccordionStory,
      },
      {
        id: 'alert-dialog',
        label: 'Alert Dialog',
        description:
          'A modal confirmation that requires an explicit response before proceeding.',
        Story: AlertDialogStory,
      },
      {
        id: 'autocomplete',
        label: 'Autocomplete',
        description:
          'A free-form text input that offers filtered suggestions as you type.',
        Story: AutocompleteStory,
      },
      {
        id: 'avatar',
        label: 'Avatar',
        description:
          'An image, initials, or BlurHash fallback with a shared loading lifecycle.',
        Story: AvatarStory,
      },
      {
        id: 'button',
        label: 'Button',
        description: 'An action primitive with Boutlet appearance and tone variants.',
        Story: ButtonStory,
      },
      {
        id: 'checkbox',
        label: 'Checkbox',
        description: 'A binary or indeterminate control backed by a native form input.',
        Story: CheckboxStory,
      },
      {
        id: 'checkbox-group',
        label: 'Checkbox Group',
        description:
          'A shared string-array selection model with optional parent checkbox behavior.',
        Story: CheckboxGroupStory,
      },
      {
        id: 'collapsible',
        label: 'Collapsible',
        description: 'A single disclosure panel controlled by an accessible trigger.',
        Story: CollapsibleStory,
      },
      {
        id: 'combobox',
        label: 'Combobox',
        description:
          'A filterable single or multiple selection control with persistent values.',
        Story: ComboboxStory,
      },
      {
        id: 'dialog',
        label: 'Dialog',
        description:
          'A modal or non-modal popup with composable content, focus management, and typed detached triggers.',
        Story: DialogStory,
      },
      {
        id: 'drawer',
        label: 'Drawer',
        description:
          'A directional edge panel with swipe gestures, snap points, nested stacking, and keyboard awareness.',
        Story: DrawerStory,
      },
      {
        id: 'field',
        label: 'Field',
        description:
          'Accessible labeling, description, and validation for form controls.',
        Story: FieldStory,
      },
      {
        id: 'fieldset',
        label: 'Fieldset',
        description:
          'A native group of related controls with a shared accessible legend.',
        Story: FieldsetStory,
      },
      {
        id: 'form',
        label: 'Form',
        description:
          'A native form with consolidated validation, submission, and server errors.',
        Story: FormStory,
      },
      {
        id: 'input',
        label: 'Input',
        description: 'A native text control with Boutlet field states and sizing.',
        Story: InputStory,
      },
      {
        id: 'menu',
        label: 'Menu',
        description:
          'An action menu with choices, nested popups, and typed detached triggers.',
        Story: MenuStory,
      },
      {
        id: 'meter',
        label: 'Meter',
        description: 'A read-only measurement displayed within a known numeric range.',
        Story: MeterStory,
      },
      {
        id: 'number-field',
        label: 'Number Field',
        description: 'A formatted numeric input with stepping and pointer scrubbing.',
        Story: NumberFieldStory,
      },
      {
        id: 'otp-field',
        label: 'OTP Field',
        description:
          'A multi-slot verification code input with paste, validation, and form completion behavior.',
        Story: OTPFieldStory,
      },
      {
        id: 'popover',
        label: 'Popover',
        description:
          'An anchored interactive surface with modal behavior, hover opening, and typed detached triggers.',
        Story: PopoverStory,
      },
      {
        id: 'preview-card',
        label: 'Preview Card',
        description:
          'A sighted-user enhancement that previews a link destination on hover or focus.',
        Story: PreviewCardStory,
      },
      {
        id: 'progress',
        label: 'Progress',
        description:
          'A determinate or indeterminate task completion indicator with accessible value text.',
        Story: ProgressStory,
      },
      {
        id: 'radio',
        label: 'Radio',
        description: 'A single-choice group with native form and keyboard behavior.',
        Story: RadioStory,
      },
      {
        id: 'scroll-area',
        label: 'Scroll Area',
        description:
          'A native scroll container with custom overlay scrollbars and overflow-aware edge fades.',
        Story: ScrollAreaStory,
      },
      {
        id: 'select',
        label: 'Select',
        description: 'An accessible single-selection control built from explicit parts.',
        Story: SelectStory,
      },
      {
        id: 'separator',
        label: 'Separator',
        description: 'A semantic divider for horizontal and vertical content groups.',
        Story: SeparatorStory,
      },
      {
        id: 'skeleton',
        label: 'Skeleton',
        description:
          'A decorative loading placeholder with Boutlet surfaces, shape, and motion treatments.',
        Story: SkeletonStory,
      },
      {
        id: 'slider',
        label: 'Slider',
        description: 'A single or multi-thumb range input with precise keyboard control.',
        Story: SliderStory,
      },
      {
        id: 'switch',
        label: 'Switch',
        description: 'An immediate on/off setting control backed by a native form input.',
        Story: SwitchStory,
      },
      {
        id: 'tabs',
        label: 'Tabs',
        description:
          'A keyboard-navigable set of related panels with animated indicators and content.',
        Story: TabsStory,
      },
      {
        id: 'text-area',
        label: 'Text Area',
        description:
          'A native multiline text control with Input styling and Base UI Field integration.',
        Story: TextAreaStory,
      },
      {
        id: 'toast',
        label: 'Toast',
        description:
          'Stacked or anchored notifications with a global manager, actions, updates, and swipe dismissal.',
        Story: ToastStory,
      },
      {
        id: 'toggle',
        label: 'Toggle',
        description:
          'A controlled or uncontrolled two-state button with an accessible pressed state.',
        Story: ToggleStory,
      },
      {
        id: 'toggle-group',
        label: 'Toggle Group',
        description:
          'A single or multiple selection group with shared styling and roving keyboard focus.',
        Story: ToggleGroupStory,
      },
      {
        id: 'toolbar',
        label: 'Toolbar',
        description:
          'A directional composite of buttons, toggles, links, popup triggers, and optional inputs.',
        Story: ToolbarStory,
      },
      {
        id: 'tooltip',
        label: 'Tooltip',
        description:
          'A supplementary visual label with shared delays, typed detached triggers, and collision-aware positioning.',
        Story: TooltipStory,
      },
    ],
  },
  postComponentGroup,
] as const satisfies readonly ComponentGroupDefinition[];

export const defaultComponentGroup = componentCatalog[0];
export const defaultComponentStory = defaultComponentGroup.stories[0];
export const defaultComponentPath = getComponentPath(
  defaultComponentGroup.id,
  defaultComponentStory.id,
);

export function getComponentPath(groupId: string, componentId: string) {
  return `/__bui/${groupId}/${componentId}`;
}

export function findComponentGroup(groupId: string | undefined) {
  return componentCatalog.find((group) => group.id === groupId);
}

export function findComponentStory(
  group: ComponentGroupDefinition,
  componentId: string | undefined,
) {
  return group.stories.find((story) => story.id === componentId);
}
