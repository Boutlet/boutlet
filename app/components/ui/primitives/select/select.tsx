import { Select as BaseSelect } from '@base-ui/react/select';
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import { selectSeparatorVariants, selectVariants } from './select.variants';

const styles = selectVariants();

export type SelectProps<
  Value,
  Multiple extends boolean | undefined = false,
> = BaseSelect.Root.Props<Value, Multiple>;

export function Select<Value, Multiple extends boolean | undefined = false>(
  props: SelectProps<Value, Multiple>,
): React.JSX.Element {
  return <BaseSelect.Root<Value, Multiple> {...props} />;
}

export type SelectLabelProps = BaseSelect.Label.Props;

export function SelectLabel({ className, ...props }: SelectLabelProps) {
  return (
    <BaseSelect.Label
      {...props}
      data-slot="select-label"
      className={mergeStateClassName<BaseSelect.Label.State>(styles.label(), className)}
    />
  );
}

export type SelectTriggerProps = BaseSelect.Trigger.Props &
  VariantProps<typeof selectVariants> & {
    /** Replaces the default chevron. Pass `null` to hide it. */
    icon?: React.ReactNode;
  };

export function SelectTrigger({
  children,
  className,
  icon,
  size,
  ...props
}: SelectTriggerProps) {
  return (
    <BaseSelect.Trigger
      {...props}
      data-slot="select-trigger"
      className={mergeStateClassName<BaseSelect.Trigger.State>(
        selectVariants({ size }).trigger(),
        className,
      )}
    >
      {children}
      {icon === undefined ? <SelectIcon /> : icon}
    </BaseSelect.Trigger>
  );
}

export type SelectValueProps = BaseSelect.Value.Props;

export function SelectValue({ className, ...props }: SelectValueProps) {
  return (
    <BaseSelect.Value
      {...props}
      data-slot="select-value"
      className={mergeStateClassName<BaseSelect.Value.State>(styles.value(), className)}
    />
  );
}

export type SelectIconProps = BaseSelect.Icon.Props;

export function SelectIcon({ children, className, ...props }: SelectIconProps) {
  return (
    <BaseSelect.Icon
      {...props}
      data-slot="select-icon"
      className={mergeStateClassName<BaseSelect.Icon.State>(styles.icon(), className)}
    >
      {children === undefined ? <ChevronDownIcon aria-hidden="true" /> : children}
    </BaseSelect.Icon>
  );
}

export type SelectPortalProps = BaseSelect.Portal.Props;

export function SelectPortal({ className, ...props }: SelectPortalProps) {
  return (
    <BaseSelect.Portal
      {...props}
      data-slot="select-portal"
      className={mergeStateClassName<BaseSelect.Portal.State>(styles.portal(), className)}
    />
  );
}

export type SelectBackdropProps = BaseSelect.Backdrop.Props;

export function SelectBackdrop({ className, ...props }: SelectBackdropProps) {
  return (
    <BaseSelect.Backdrop
      {...props}
      data-slot="select-backdrop"
      className={mergeStateClassName<BaseSelect.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type SelectPositionerProps = BaseSelect.Positioner.Props;

export function SelectPositioner({ className, ...props }: SelectPositionerProps) {
  return (
    <BaseSelect.Positioner
      {...props}
      data-slot="select-positioner"
      className={mergeStateClassName<BaseSelect.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type SelectPopupProps = BaseSelect.Popup.Props;

export function SelectPopup({ className, ...props }: SelectPopupProps) {
  return (
    <BaseSelect.Popup
      {...props}
      data-slot="select-popup"
      className={mergeStateClassName<BaseSelect.Popup.State>(styles.popup(), className)}
    />
  );
}

export type SelectListProps = BaseSelect.List.Props;

export function SelectList({ className, ...props }: SelectListProps) {
  return (
    <BaseSelect.List
      {...props}
      data-slot="select-list"
      className={mergeStateClassName<BaseSelect.List.State>(styles.list(), className)}
    />
  );
}

export type SelectItemProps = BaseSelect.Item.Props;

export function SelectItem({ className, ...props }: SelectItemProps) {
  return (
    <BaseSelect.Item
      {...props}
      data-slot="select-item"
      className={mergeStateClassName<BaseSelect.Item.State>(styles.item(), className)}
    />
  );
}

export type SelectItemTextProps = BaseSelect.ItemText.Props;

export function SelectItemText({ className, ...props }: SelectItemTextProps) {
  return (
    <BaseSelect.ItemText
      {...props}
      data-slot="select-item-text"
      className={mergeStateClassName<BaseSelect.ItemText.State>(
        styles.itemText(),
        className,
      )}
    />
  );
}

export type SelectItemIndicatorProps = BaseSelect.ItemIndicator.Props;

export function SelectItemIndicator({
  children,
  className,
  ...props
}: SelectItemIndicatorProps) {
  return (
    <BaseSelect.ItemIndicator
      {...props}
      data-slot="select-item-indicator"
      className={mergeStateClassName<BaseSelect.ItemIndicator.State>(
        styles.itemIndicator(),
        className,
      )}
    >
      {children === undefined ? <CheckIcon aria-hidden="true" /> : children}
    </BaseSelect.ItemIndicator>
  );
}

export type SelectArrowProps = BaseSelect.Arrow.Props;

export function SelectArrow({ children, className, ...props }: SelectArrowProps) {
  return (
    <BaseSelect.Arrow
      {...props}
      data-slot="select-arrow"
      className={mergeStateClassName<BaseSelect.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="select-arrow-shape"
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
    </BaseSelect.Arrow>
  );
}

export type SelectScrollUpArrowProps = BaseSelect.ScrollUpArrow.Props;

export function SelectScrollUpArrow({
  children,
  className,
  ...props
}: SelectScrollUpArrowProps) {
  return (
    <BaseSelect.ScrollUpArrow
      {...props}
      data-slot="select-scroll-up-arrow"
      className={mergeStateClassName<BaseSelect.ScrollUpArrow.State>(
        styles.scrollArrow({ className: styles.scrollUpArrow() }),
        className,
      )}
    >
      {children === undefined ? <ChevronUpIcon aria-hidden="true" /> : children}
    </BaseSelect.ScrollUpArrow>
  );
}

export type SelectScrollDownArrowProps = BaseSelect.ScrollDownArrow.Props;

export function SelectScrollDownArrow({
  children,
  className,
  ...props
}: SelectScrollDownArrowProps) {
  return (
    <BaseSelect.ScrollDownArrow
      {...props}
      data-slot="select-scroll-down-arrow"
      className={mergeStateClassName<BaseSelect.ScrollDownArrow.State>(
        styles.scrollArrow({ className: styles.scrollDownArrow() }),
        className,
      )}
    >
      {children === undefined ? <ChevronDownIcon aria-hidden="true" /> : children}
    </BaseSelect.ScrollDownArrow>
  );
}

export type SelectGroupProps = BaseSelect.Group.Props;

export function SelectGroup({ className, ...props }: SelectGroupProps) {
  return (
    <BaseSelect.Group
      {...props}
      data-slot="select-group"
      className={mergeStateClassName<BaseSelect.Group.State>(styles.group(), className)}
    />
  );
}

export type SelectGroupLabelProps = BaseSelect.GroupLabel.Props;

export function SelectGroupLabel({ className, ...props }: SelectGroupLabelProps) {
  return (
    <BaseSelect.GroupLabel
      {...props}
      data-slot="select-group-label"
      className={mergeStateClassName<BaseSelect.GroupLabel.State>(
        styles.groupLabel(),
        className,
      )}
    />
  );
}

export type SelectSeparatorProps = BaseSelect.Separator.Props;

export function SelectSeparator({
  className,
  orientation = 'horizontal',
  ...props
}: SelectSeparatorProps) {
  return (
    <BaseSelect.Separator
      {...props}
      data-slot="select-separator"
      orientation={orientation}
      className={mergeStateClassName<BaseSelect.Separator.State>(
        selectSeparatorVariants({ orientation }),
        className,
      )}
    />
  );
}
