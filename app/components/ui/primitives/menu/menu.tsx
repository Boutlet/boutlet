import { Menu as BaseMenu } from '@base-ui/react/menu';
import { CheckIcon, ChevronRightIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import {
  menuChoiceItemVariants,
  menuItemVariants,
  menuSeparatorVariants,
  menuSubmenuTriggerVariants,
  menuTriggerVariants,
  menuVariants,
} from './menu.variants';

const styles = menuVariants();

export type MenuState = BaseMenu.Root.State;
export type MenuActions = BaseMenu.Root.Actions;
export type MenuChangeEventReason = BaseMenu.Root.ChangeEventReason;
export type MenuChangeEventDetails = BaseMenu.Root.ChangeEventDetails;
export type MenuOrientation = BaseMenu.Root.Orientation;
export type MenuHandle<Payload = unknown> = BaseMenu.Handle<Payload>;

export const createMenuHandle = BaseMenu.createHandle;

export type MenuProps<Payload = unknown> = BaseMenu.Root.Props<Payload>;

export function Menu<Payload = unknown>(props: MenuProps<Payload>): React.JSX.Element {
  return <BaseMenu.Root<Payload> {...props} />;
}

export type MenuTriggerState = BaseMenu.Trigger.State;
export type MenuTriggerProps<Payload = unknown> = BaseMenu.Trigger.Props<Payload> &
  VariantProps<typeof menuTriggerVariants>;

export function MenuTrigger<Payload = unknown>({
  appearance,
  className,
  size,
  ...props
}: MenuTriggerProps<Payload>) {
  return (
    <BaseMenu.Trigger<Payload>
      {...props}
      data-slot="menu-trigger"
      className={mergeStateClassName<BaseMenu.Trigger.State>(
        menuTriggerVariants({ appearance, size }),
        className,
      )}
    />
  );
}

export type MenuPortalProps = BaseMenu.Portal.Props;
export type MenuPortalState = BaseMenu.Portal.State;

export function MenuPortal({ className, ...props }: MenuPortalProps) {
  return (
    <BaseMenu.Portal
      {...props}
      data-slot="menu-portal"
      className={mergeStateClassName<BaseMenu.Portal.State>(styles.portal(), className)}
    />
  );
}

export type MenuBackdropState = BaseMenu.Backdrop.State;
export type MenuBackdropProps = BaseMenu.Backdrop.Props;

export function MenuBackdrop({ className, ...props }: MenuBackdropProps) {
  return (
    <BaseMenu.Backdrop
      {...props}
      data-slot="menu-backdrop"
      className={mergeStateClassName<BaseMenu.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type MenuPositionerState = BaseMenu.Positioner.State;
export type MenuPositionerProps = BaseMenu.Positioner.Props;

export function MenuPositioner({ className, ...props }: MenuPositionerProps) {
  return (
    <BaseMenu.Positioner
      {...props}
      data-slot="menu-positioner"
      className={mergeStateClassName<BaseMenu.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type MenuPopupState = BaseMenu.Popup.State;
export type MenuPopupProps = BaseMenu.Popup.Props;

export function MenuPopup({ className, ...props }: MenuPopupProps) {
  return (
    <BaseMenu.Popup
      {...props}
      data-slot="menu-popup"
      className={mergeStateClassName<BaseMenu.Popup.State>(styles.popup(), className)}
    />
  );
}

export type MenuViewportState = BaseMenu.Viewport.State;
export type MenuViewportProps = BaseMenu.Viewport.Props;

export function MenuViewport({ className, ...props }: MenuViewportProps) {
  return (
    <BaseMenu.Viewport
      {...props}
      data-slot="menu-viewport"
      className={mergeStateClassName<BaseMenu.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type MenuArrowState = BaseMenu.Arrow.State;
export type MenuArrowProps = BaseMenu.Arrow.Props;

export function MenuArrow({ children, className, ...props }: MenuArrowProps) {
  return (
    <BaseMenu.Arrow
      {...props}
      data-slot="menu-arrow"
      className={mergeStateClassName<BaseMenu.Arrow.State>(styles.arrow(), className)}
    >
      {children === undefined ? (
        <svg
          data-slot="menu-arrow-shape"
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
    </BaseMenu.Arrow>
  );
}

export type MenuItemState = BaseMenu.Item.State;
export type MenuItemProps = BaseMenu.Item.Props & VariantProps<typeof menuItemVariants>;

export function MenuItem({ className, inset, tone, ...props }: MenuItemProps) {
  return (
    <BaseMenu.Item
      {...props}
      data-slot="menu-item"
      className={mergeStateClassName<BaseMenu.Item.State>(
        menuItemVariants({ inset, tone }),
        className,
      )}
    />
  );
}

export type MenuLinkItemState = BaseMenu.LinkItem.State;
export type MenuLinkItemProps = BaseMenu.LinkItem.Props &
  VariantProps<typeof menuItemVariants>;

export function MenuLinkItem({ className, inset, tone, ...props }: MenuLinkItemProps) {
  return (
    <BaseMenu.LinkItem
      {...props}
      data-slot="menu-link-item"
      className={mergeStateClassName<BaseMenu.LinkItem.State>(
        menuItemVariants({ inset, tone }),
        className,
      )}
    />
  );
}

export type MenuGroupProps = BaseMenu.Group.Props;
export type MenuGroupState = BaseMenu.Group.State;

export function MenuGroup({ className, ...props }: MenuGroupProps) {
  return (
    <BaseMenu.Group
      {...props}
      data-slot="menu-group"
      className={mergeStateClassName<BaseMenu.Group.State>(styles.group(), className)}
    />
  );
}

export type MenuGroupLabelProps = BaseMenu.GroupLabel.Props;
export type MenuGroupLabelState = BaseMenu.GroupLabel.State;

export function MenuGroupLabel({ className, ...props }: MenuGroupLabelProps) {
  return (
    <BaseMenu.GroupLabel
      {...props}
      data-slot="menu-group-label"
      className={mergeStateClassName<BaseMenu.GroupLabel.State>(
        styles.groupLabel(),
        className,
      )}
    />
  );
}

export type MenuSeparatorState = BaseMenu.Separator.State;
export type MenuSeparatorProps = BaseMenu.Separator.Props;

export function MenuSeparator({
  className,
  orientation = 'horizontal',
  ...props
}: MenuSeparatorProps) {
  return (
    <BaseMenu.Separator
      {...props}
      data-slot="menu-separator"
      orientation={orientation}
      className={mergeStateClassName<BaseMenu.Separator.State>(
        menuSeparatorVariants({ orientation }),
        className,
      )}
    />
  );
}

export type MenuSubmenuState = BaseMenu.SubmenuRoot.State;
export type MenuSubmenuChangeEventReason = BaseMenu.SubmenuRoot.ChangeEventReason;
export type MenuSubmenuChangeEventDetails = BaseMenu.SubmenuRoot.ChangeEventDetails;
export type MenuSubmenuProps = BaseMenu.SubmenuRoot.Props;

export function MenuSubmenu(props: MenuSubmenuProps) {
  return <BaseMenu.SubmenuRoot {...props} />;
}

export type MenuSubmenuTriggerState = BaseMenu.SubmenuTrigger.State;
export type MenuSubmenuTriggerProps = BaseMenu.SubmenuTrigger.Props &
  VariantProps<typeof menuSubmenuTriggerVariants> & {
    /** Replaces the default chevron. Pass `null` to hide it. */
    icon?: React.ReactNode;
  };

export function MenuSubmenuTrigger({
  children,
  className,
  icon,
  inset,
  tone,
  ...props
}: MenuSubmenuTriggerProps) {
  return (
    <BaseMenu.SubmenuTrigger
      {...props}
      data-slot="menu-submenu-trigger"
      className={mergeStateClassName<BaseMenu.SubmenuTrigger.State>(
        menuSubmenuTriggerVariants({ inset, tone }),
        className,
      )}
    >
      {children}
      {icon === undefined ? (
        <ChevronRightIcon
          data-slot="menu-submenu-trigger-icon"
          aria-hidden="true"
          className="ml-auto"
        />
      ) : (
        icon
      )}
    </BaseMenu.SubmenuTrigger>
  );
}

export type MenuCheckboxItemState = BaseMenu.CheckboxItem.State;
export type MenuCheckboxItemChangeEventReason = BaseMenu.CheckboxItem.ChangeEventReason;
export type MenuCheckboxItemChangeEventDetails = BaseMenu.CheckboxItem.ChangeEventDetails;
export type MenuCheckboxItemProps = BaseMenu.CheckboxItem.Props &
  Omit<VariantProps<typeof menuChoiceItemVariants>, 'inset'>;

export function MenuCheckboxItem({ className, tone, ...props }: MenuCheckboxItemProps) {
  return (
    <BaseMenu.CheckboxItem
      {...props}
      data-slot="menu-checkbox-item"
      className={mergeStateClassName<BaseMenu.CheckboxItem.State>(
        menuChoiceItemVariants({ tone }),
        className,
      )}
    />
  );
}

export type MenuCheckboxItemIndicatorState = BaseMenu.CheckboxItemIndicator.State;
export type MenuCheckboxItemIndicatorProps = BaseMenu.CheckboxItemIndicator.Props;

export function MenuCheckboxItemIndicator({
  children,
  className,
  ...props
}: MenuCheckboxItemIndicatorProps) {
  return (
    <BaseMenu.CheckboxItemIndicator
      {...props}
      data-slot="menu-checkbox-item-indicator"
      className={mergeStateClassName<BaseMenu.CheckboxItemIndicator.State>(
        styles.indicator(),
        className,
      )}
    >
      {children === undefined ? <CheckIcon aria-hidden="true" /> : children}
    </BaseMenu.CheckboxItemIndicator>
  );
}

export type MenuRadioGroupState = BaseMenu.RadioGroup.State;
export type MenuRadioGroupChangeEventReason = BaseMenu.RadioGroup.ChangeEventReason;
export type MenuRadioGroupChangeEventDetails = BaseMenu.RadioGroup.ChangeEventDetails;
export type MenuRadioGroupProps<Value = unknown> = Omit<
  BaseMenu.RadioGroup.Props,
  'defaultValue' | 'onValueChange' | 'value'
> & {
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value, eventDetails: MenuRadioGroupChangeEventDetails) => void;
};

export function MenuRadioGroup<Value = unknown>({
  className,
  ...props
}: MenuRadioGroupProps<Value>) {
  return (
    <BaseMenu.RadioGroup
      {...props}
      data-slot="menu-radio-group"
      className={mergeStateClassName<BaseMenu.RadioGroup.State>(
        styles.group(),
        className,
      )}
    />
  );
}

export type MenuRadioItemState = BaseMenu.RadioItem.State;
export type MenuRadioItemProps<Value = unknown> = Omit<
  BaseMenu.RadioItem.Props,
  'value'
> &
  Omit<VariantProps<typeof menuChoiceItemVariants>, 'inset'> & {
    value: Value;
  };

export function MenuRadioItem<Value = unknown>({
  className,
  tone,
  ...props
}: MenuRadioItemProps<Value>) {
  return (
    <BaseMenu.RadioItem
      {...props}
      data-slot="menu-radio-item"
      className={mergeStateClassName<BaseMenu.RadioItem.State>(
        menuChoiceItemVariants({ tone }),
        className,
      )}
    />
  );
}

export type MenuRadioItemIndicatorState = BaseMenu.RadioItemIndicator.State;
export type MenuRadioItemIndicatorProps = BaseMenu.RadioItemIndicator.Props;

export function MenuRadioItemIndicator({
  children,
  className,
  ...props
}: MenuRadioItemIndicatorProps) {
  return (
    <BaseMenu.RadioItemIndicator
      {...props}
      data-slot="menu-radio-item-indicator"
      className={mergeStateClassName<BaseMenu.RadioItemIndicator.State>(
        styles.indicator(),
        className,
      )}
    >
      {children === undefined ? (
        <span
          data-slot="menu-radio-item-indicator-dot"
          aria-hidden="true"
          className="size-2 rounded-full bg-current"
        />
      ) : (
        children
      )}
    </BaseMenu.RadioItemIndicator>
  );
}

export type MenuShortcutProps = React.ComponentPropsWithoutRef<'span'>;

export function MenuShortcut({ className, ...props }: MenuShortcutProps) {
  return (
    <span
      {...props}
      data-slot="menu-shortcut"
      aria-hidden="true"
      className={styles.shortcut({ className })}
    />
  );
}
