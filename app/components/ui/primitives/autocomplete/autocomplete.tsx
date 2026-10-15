import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete';
import { ChevronDownIcon, XIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { inputVariants } from '~/components/ui/primitives/input';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import {
  autocompleteSeparatorVariants,
  autocompleteVariants,
} from './autocomplete.variants';

const styles = autocompleteVariants();

export type AutocompleteProps<ItemValue> = BaseAutocomplete.Root.Props<ItemValue>;

export const Autocomplete: typeof BaseAutocomplete.Root = BaseAutocomplete.Root;

export type AutocompleteValueProps = BaseAutocomplete.Value.Props;

export function AutocompleteValue(props: AutocompleteValueProps) {
  return <BaseAutocomplete.Value {...props} />;
}

export type AutocompleteInputGroupProps = React.ComponentProps<
  typeof BaseAutocomplete.InputGroup
>;

export function AutocompleteInputGroup({
  className,
  ...props
}: AutocompleteInputGroupProps) {
  return (
    <BaseAutocomplete.InputGroup
      {...props}
      data-slot="autocomplete-input-group"
      className={mergeStateClassName<BaseAutocomplete.InputGroup.State>(
        styles.inputGroup(),
        className,
      )}
    />
  );
}

export type AutocompleteInputProps = React.ComponentProps<typeof BaseAutocomplete.Input> &
  VariantProps<typeof inputVariants>;

export function AutocompleteInput({
  className,
  controlSize,
  ...props
}: AutocompleteInputProps) {
  return (
    <BaseAutocomplete.Input
      {...props}
      data-slot="autocomplete-input"
      className={mergeStateClassName<BaseAutocomplete.Input.State>(
        inputVariants({ controlSize }),
        className,
      )}
    />
  );
}

export type AutocompleteTriggerProps = React.ComponentProps<
  typeof BaseAutocomplete.Trigger
>;

export function AutocompleteTrigger({
  children,
  className,
  ...props
}: AutocompleteTriggerProps) {
  return (
    <BaseAutocomplete.Trigger
      {...props}
      data-slot="autocomplete-trigger"
      className={mergeStateClassName<BaseAutocomplete.Trigger.State>(
        styles.trigger(),
        className,
      )}
    >
      {children === undefined ? <AutocompleteIcon /> : children}
    </BaseAutocomplete.Trigger>
  );
}

export type AutocompleteIconProps = React.ComponentProps<typeof BaseAutocomplete.Icon>;

export function AutocompleteIcon({
  children,
  className,
  ...props
}: AutocompleteIconProps) {
  return (
    <BaseAutocomplete.Icon
      {...props}
      data-slot="autocomplete-icon"
      className={mergeStateClassName<BaseAutocomplete.Icon.State>(
        styles.icon(),
        className,
      )}
    >
      {children === undefined ? <ChevronDownIcon aria-hidden="true" /> : children}
    </BaseAutocomplete.Icon>
  );
}

export type AutocompleteClearProps = React.ComponentProps<typeof BaseAutocomplete.Clear>;

export function AutocompleteClear({
  children,
  className,
  ...props
}: AutocompleteClearProps) {
  const ui = useUiTranslation();
  return (
    <BaseAutocomplete.Clear
      aria-label={ui('shared.clearInput')}
      {...props}
      data-slot="autocomplete-clear"
      className={mergeStateClassName<BaseAutocomplete.Clear.State>(
        styles.clear(),
        className,
      )}
    >
      {children === undefined ? <XIcon aria-hidden="true" /> : children}
    </BaseAutocomplete.Clear>
  );
}

export type AutocompletePortalProps = React.ComponentProps<
  typeof BaseAutocomplete.Portal
>;

export function AutocompletePortal({ className, ...props }: AutocompletePortalProps) {
  return (
    <BaseAutocomplete.Portal
      {...props}
      data-slot="autocomplete-portal"
      className={mergeStateClassName<BaseAutocomplete.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type AutocompleteBackdropProps = React.ComponentProps<
  typeof BaseAutocomplete.Backdrop
>;

export function AutocompleteBackdrop({ className, ...props }: AutocompleteBackdropProps) {
  return (
    <BaseAutocomplete.Backdrop
      {...props}
      data-slot="autocomplete-backdrop"
      className={mergeStateClassName<BaseAutocomplete.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type AutocompletePositionerProps = React.ComponentProps<
  typeof BaseAutocomplete.Positioner
>;

export function AutocompletePositioner({
  className,
  ...props
}: AutocompletePositionerProps) {
  return (
    <BaseAutocomplete.Positioner
      {...props}
      data-slot="autocomplete-positioner"
      className={mergeStateClassName<BaseAutocomplete.Positioner.State>(
        styles.positioner(),
        className,
      )}
    />
  );
}

export type AutocompletePopupProps = React.ComponentProps<typeof BaseAutocomplete.Popup>;

export function AutocompletePopup({ className, ...props }: AutocompletePopupProps) {
  return (
    <BaseAutocomplete.Popup
      {...props}
      data-slot="autocomplete-popup"
      className={mergeStateClassName<BaseAutocomplete.Popup.State>(
        styles.popup(),
        className,
      )}
    />
  );
}

export type AutocompleteArrowProps = React.ComponentProps<typeof BaseAutocomplete.Arrow>;

export function AutocompleteArrow({
  children,
  className,
  ...props
}: AutocompleteArrowProps) {
  return (
    <BaseAutocomplete.Arrow
      {...props}
      data-slot="autocomplete-arrow"
      className={mergeStateClassName<BaseAutocomplete.Arrow.State>(
        styles.arrow(),
        className,
      )}
    >
      {children === undefined ? (
        <svg
          data-slot="autocomplete-arrow-shape"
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
    </BaseAutocomplete.Arrow>
  );
}

export type AutocompleteStatusProps = React.ComponentProps<
  typeof BaseAutocomplete.Status
>;

export function AutocompleteStatus({ className, ...props }: AutocompleteStatusProps) {
  return (
    <BaseAutocomplete.Status
      {...props}
      data-slot="autocomplete-status"
      className={mergeStateClassName<BaseAutocomplete.Status.State>(
        styles.status(),
        className,
      )}
    />
  );
}

export type AutocompleteEmptyProps = React.ComponentProps<typeof BaseAutocomplete.Empty>;

export function AutocompleteEmpty({ className, ...props }: AutocompleteEmptyProps) {
  return (
    <BaseAutocomplete.Empty
      {...props}
      data-slot="autocomplete-empty"
      className={mergeStateClassName<BaseAutocomplete.Empty.State>(
        styles.empty(),
        className,
      )}
    />
  );
}

export type AutocompleteListProps = React.ComponentProps<typeof BaseAutocomplete.List>;

export function AutocompleteList({ className, ...props }: AutocompleteListProps) {
  return (
    <BaseAutocomplete.List
      {...props}
      data-slot="autocomplete-list"
      className={mergeStateClassName<BaseAutocomplete.List.State>(
        styles.list(),
        className,
      )}
    />
  );
}

export type AutocompleteRowProps = React.ComponentProps<typeof BaseAutocomplete.Row>;

export function AutocompleteRow({ className, ...props }: AutocompleteRowProps) {
  return (
    <BaseAutocomplete.Row
      {...props}
      data-slot="autocomplete-row"
      className={mergeStateClassName<BaseAutocomplete.Row.State>(styles.row(), className)}
    />
  );
}

export type AutocompleteItemProps = React.ComponentProps<typeof BaseAutocomplete.Item>;

export function AutocompleteItem({ className, ...props }: AutocompleteItemProps) {
  return (
    <BaseAutocomplete.Item
      {...props}
      data-slot="autocomplete-item"
      className={mergeStateClassName<BaseAutocomplete.Item.State>(
        styles.item(),
        className,
      )}
    />
  );
}

export type AutocompleteGroupProps = React.ComponentProps<typeof BaseAutocomplete.Group>;

export function AutocompleteGroup({ className, ...props }: AutocompleteGroupProps) {
  return (
    <BaseAutocomplete.Group
      {...props}
      data-slot="autocomplete-group"
      className={mergeStateClassName<BaseAutocomplete.Group.State>(
        styles.group(),
        className,
      )}
    />
  );
}

export type AutocompleteGroupLabelProps = React.ComponentProps<
  typeof BaseAutocomplete.GroupLabel
>;

export function AutocompleteGroupLabel({
  className,
  ...props
}: AutocompleteGroupLabelProps) {
  return (
    <BaseAutocomplete.GroupLabel
      {...props}
      data-slot="autocomplete-group-label"
      className={mergeStateClassName<BaseAutocomplete.GroupLabel.State>(
        styles.groupLabel(),
        className,
      )}
    />
  );
}

export type AutocompleteSeparatorProps = React.ComponentProps<
  typeof BaseAutocomplete.Separator
>;

export function AutocompleteSeparator({
  className,
  orientation = 'horizontal',
  ...props
}: AutocompleteSeparatorProps) {
  return (
    <BaseAutocomplete.Separator
      {...props}
      data-slot="autocomplete-separator"
      orientation={orientation}
      className={mergeStateClassName<BaseAutocomplete.Separator.State>(
        autocompleteSeparatorVariants({ orientation }),
        className,
      )}
    />
  );
}

export type AutocompleteCollectionProps = BaseAutocomplete.Collection.Props;

export function AutocompleteCollection(props: AutocompleteCollectionProps) {
  return <BaseAutocomplete.Collection {...props} />;
}

export const useAutocompleteFilter: typeof BaseAutocomplete.useFilter =
  BaseAutocomplete.useFilter;

export const useAutocompleteFilteredItems: typeof BaseAutocomplete.useFilteredItems =
  BaseAutocomplete.useFilteredItems;
