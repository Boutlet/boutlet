import { Combobox as BaseCombobox } from '@base-ui/react/combobox';
import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { inputVariants } from '~/components/ui/primitives/input';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import {
  comboboxChipsVariants,
  comboboxInputVariants,
  comboboxSeparatorVariants,
  comboboxTriggerVariants,
  comboboxVariants,
} from './combobox.variants';

const styles = comboboxVariants();

export type ComboboxProps<
  Value,
  Multiple extends boolean | undefined = false,
> = BaseCombobox.Root.Props<Value, Multiple>;

export function Combobox<Value, Multiple extends boolean | undefined = false>(
  props: ComboboxProps<Value, Multiple>,
): React.JSX.Element {
  return <BaseCombobox.Root<Value, Multiple> {...props} />;
}

export type ComboboxLabelProps = BaseCombobox.Label.Props;

export function ComboboxLabel({ className, ...props }: ComboboxLabelProps) {
  return (
    <BaseCombobox.Label
      {...props}
      data-slot="combobox-label"
      className={mergeStateClassName<BaseCombobox.Label.State>(styles.label(), className)}
    />
  );
}

export type ComboboxValueProps = BaseCombobox.Value.Props;

export function ComboboxValue(props: ComboboxValueProps) {
  return <BaseCombobox.Value {...props} />;
}

export type ComboboxInputGroupProps = BaseCombobox.InputGroup.Props;

export function ComboboxInputGroup({ className, ...props }: ComboboxInputGroupProps) {
  return (
    <BaseCombobox.InputGroup
      {...props}
      data-slot="combobox-input-group"
      className={mergeStateClassName<BaseCombobox.InputGroup.State>(
        styles.inputGroup(),
        className,
      )}
    />
  );
}

export type ComboboxInputProps = BaseCombobox.Input.Props &
  VariantProps<typeof inputVariants> &
  VariantProps<typeof comboboxInputVariants>;

export function ComboboxInput({
  appearance = 'control',
  className,
  controlSize,
  ...props
}: ComboboxInputProps) {
  const defaultClassName =
    appearance === 'embedded'
      ? comboboxInputVariants({ appearance })
      : inputVariants({ controlSize });

  return (
    <BaseCombobox.Input
      {...props}
      data-slot="combobox-input"
      className={mergeStateClassName<BaseCombobox.Input.State>(
        defaultClassName,
        className,
      )}
    />
  );
}

export type ComboboxTriggerProps = BaseCombobox.Trigger.Props &
  VariantProps<typeof comboboxTriggerVariants> & {
    /** Replaces the default chevron. Pass `null` to hide it. */
    icon?: React.ReactNode;
  };

export function ComboboxTrigger({
  appearance,
  children,
  className,
  icon,
  size,
  ...props
}: ComboboxTriggerProps) {
  return (
    <BaseCombobox.Trigger
      {...props}
      data-slot="combobox-trigger"
      className={mergeStateClassName<BaseCombobox.Trigger.State>(
        comboboxTriggerVariants({ appearance, size }),
        className,
      )}
    >
      {children}
      {icon === undefined ? <ComboboxIcon /> : icon}
    </BaseCombobox.Trigger>
  );
}

export type ComboboxIconProps = BaseCombobox.Icon.Props;

export function ComboboxIcon({ children, className, ...props }: ComboboxIconProps) {
  return (
    <BaseCombobox.Icon
      {...props}
      data-slot="combobox-icon"
      className={mergeStateClassName<BaseCombobox.Icon.State>(styles.icon(), className)}
    >
      {children === undefined ? <ChevronDownIcon aria-hidden="true" /> : children}
    </BaseCombobox.Icon>
  );
}

export type ComboboxClearProps = BaseCombobox.Clear.Props;

export function ComboboxClear({ children, className, ...props }: ComboboxClearProps) {
  const ui = useUiTranslation();
  return (
    <BaseCombobox.Clear
      aria-label={ui('shared.clearInput')}
      {...props}
      data-slot="combobox-clear"
      className={mergeStateClassName<BaseCombobox.Clear.State>(styles.clear(), className)}
    >
      {children === undefined ? <XIcon aria-hidden="true" /> : children}
    </BaseCombobox.Clear>
  );
}

export type ComboboxChipsProps = BaseCombobox.Chips.Props &
  VariantProps<typeof comboboxChipsVariants>;

export function ComboboxChips({ className, controlSize, ...props }: ComboboxChipsProps) {
  return (
    <BaseCombobox.Chips
      {...props}
      data-slot="combobox-chips"
      className={mergeStateClassName<BaseCombobox.Chips.State>(
        comboboxChipsVariants({ controlSize }),
        className,
      )}
    />
  );
}

export type ComboboxChipProps = BaseCombobox.Chip.Props;

export function ComboboxChip({ className, ...props }: ComboboxChipProps) {
  return (
    <BaseCombobox.Chip
      {...props}
      data-slot="combobox-chip"
      className={mergeStateClassName<BaseCombobox.Chip.State>(styles.chip(), className)}
    />
  );
}

export type ComboboxChipRemoveProps = BaseCombobox.ChipRemove.Props;

export function ComboboxChipRemove({
  children,
  className,
  ...props
}: ComboboxChipRemoveProps) {
  const ui = useUiTranslation();
  return (
    <BaseCombobox.ChipRemove
      aria-label={ui('shared.removeSelection')}
      {...props}
      data-slot="combobox-chip-remove"
      className={mergeStateClassName<BaseCombobox.ChipRemove.State>(
        styles.chipRemove(),
        className,
      )}
    >
      {children === undefined ? <XIcon aria-hidden="true" /> : children}
    </BaseCombobox.ChipRemove>
  );
}

export type ComboboxPortalProps = BaseCombobox.Portal.Props;

export function ComboboxPortal({ className, ...props }: ComboboxPortalProps) {
  return (
    <BaseCombobox.Portal
      {...props}
      data-slot="combobox-portal"
      className={mergeStateClassName<BaseCombobox.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type ComboboxBackdropProps = BaseCombobox.Backdrop.Props;

export function ComboboxBackdrop({ className, ...props }: ComboboxBackdropProps) {
  return (
    <BaseCombobox.Backdrop
      {...props}
      data-slot="combobox-backdrop"
      className={mergeStateClassName<BaseCombobox.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type ComboboxPositionerProps = BaseCombobox.Positioner.Props;

export function ComboboxPositioner({ className, ...props }: ComboboxPositionerProps) {
  return (
    <BaseCombobox.Positioner
      {...props}
      data-slot="combobox-positioner"
      className={mergeStateClassName<BaseCombobox.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type ComboboxPopupProps = BaseCombobox.Popup.Props;

export function ComboboxPopup({ className, ...props }: ComboboxPopupProps) {
  return (
    <BaseCombobox.Popup
      {...props}
      data-slot="combobox-popup"
      className={mergeStateClassName<BaseCombobox.Popup.State>(styles.popup(), className)}
    />
  );
}

export type ComboboxArrowProps = BaseCombobox.Arrow.Props;

export function ComboboxArrow({ children, className, ...props }: ComboboxArrowProps) {
  return (
    <BaseCombobox.Arrow
      {...props}
      data-slot="combobox-arrow"
      className={mergeStateClassName<BaseCombobox.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="combobox-arrow-shape"
          aria-hidden="true"
          width="20"
          height="10"
          viewBox="0 0 20 10"
          fill="currentColor"
        >
          <path d="M0 10 8.6 1.4a2 2 0 0 1 2.8 0L20 10Z" />
        </svg>
      ) : (
        children
      )}
    </BaseCombobox.Arrow>
  );
}

export type ComboboxStatusProps = BaseCombobox.Status.Props;

export function ComboboxStatus({ className, ...props }: ComboboxStatusProps) {
  return (
    <BaseCombobox.Status
      {...props}
      data-slot="combobox-status"
      className={mergeStateClassName<BaseCombobox.Status.State>(
        styles.status(),
        className,
      )}
    />
  );
}

export type ComboboxEmptyProps = BaseCombobox.Empty.Props;

export function ComboboxEmpty({ className, ...props }: ComboboxEmptyProps) {
  return (
    <BaseCombobox.Empty
      {...props}
      data-slot="combobox-empty"
      className={mergeStateClassName<BaseCombobox.Empty.State>(styles.empty(), className)}
    />
  );
}

export type ComboboxListProps = BaseCombobox.List.Props;

export function ComboboxList({ className, ...props }: ComboboxListProps) {
  return (
    <BaseCombobox.List
      {...props}
      data-slot="combobox-list"
      className={mergeStateClassName<BaseCombobox.List.State>(styles.list(), className)}
    />
  );
}

export type ComboboxRowProps = BaseCombobox.Row.Props;

export function ComboboxRow({ className, ...props }: ComboboxRowProps) {
  return (
    <BaseCombobox.Row
      {...props}
      data-slot="combobox-row"
      className={mergeStateClassName<BaseCombobox.Row.State>(styles.row(), className)}
    />
  );
}

export type ComboboxItemProps = BaseCombobox.Item.Props;

export function ComboboxItem({ className, ...props }: ComboboxItemProps) {
  return (
    <BaseCombobox.Item
      {...props}
      data-slot="combobox-item"
      className={mergeStateClassName<BaseCombobox.Item.State>(styles.item(), className)}
    />
  );
}

export type ComboboxItemIndicatorProps = BaseCombobox.ItemIndicator.Props;

export function ComboboxItemIndicator({
  children,
  className,
  ...props
}: ComboboxItemIndicatorProps) {
  return (
    <BaseCombobox.ItemIndicator
      {...props}
      data-slot="combobox-item-indicator"
      className={mergeStateClassName<BaseCombobox.ItemIndicator.State>(
        styles.itemIndicator(),
        className,
      )}
    >
      {children === undefined ? <CheckIcon aria-hidden="true" /> : children}
    </BaseCombobox.ItemIndicator>
  );
}

export type ComboboxGroupProps = BaseCombobox.Group.Props;

export function ComboboxGroup({ className, ...props }: ComboboxGroupProps) {
  return (
    <BaseCombobox.Group
      {...props}
      data-slot="combobox-group"
      className={mergeStateClassName<BaseCombobox.Group.State>(styles.group(), className)}
    />
  );
}

export type ComboboxGroupLabelProps = BaseCombobox.GroupLabel.Props;

export function ComboboxGroupLabel({ className, ...props }: ComboboxGroupLabelProps) {
  return (
    <BaseCombobox.GroupLabel
      {...props}
      data-slot="combobox-group-label"
      className={mergeStateClassName<BaseCombobox.GroupLabel.State>(
        styles.groupLabel(),
        className,
      )}
    />
  );
}

export type ComboboxSeparatorProps = BaseCombobox.Separator.Props;

export function ComboboxSeparator({
  className,
  orientation = 'horizontal',
  ...props
}: ComboboxSeparatorProps) {
  return (
    <BaseCombobox.Separator
      {...props}
      data-slot="combobox-separator"
      orientation={orientation}
      className={mergeStateClassName<BaseCombobox.Separator.State>(
        comboboxSeparatorVariants({ orientation }),
        className,
      )}
    />
  );
}

export type ComboboxCollectionProps = BaseCombobox.Collection.Props;

export function ComboboxCollection(props: ComboboxCollectionProps) {
  return <BaseCombobox.Collection {...props} />;
}

export const useComboboxFilter: typeof BaseCombobox.useFilter = BaseCombobox.useFilter;

export const useComboboxFilteredItems: typeof BaseCombobox.useFilteredItems =
  BaseCombobox.useFilteredItems;
