import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import {
  toolbarButtonVariants,
  toolbarInputVariants,
  toolbarLinkVariants,
  toolbarVariants,
} from './toolbar.variants';
import { ToolbarStyleProvider, useToolbarStyleContext } from './toolbar-style-context';

const styles = toolbarVariants();

export type ToolbarState = BaseToolbar.Root.State;
export type ToolbarOrientation = BaseToolbar.Root.Orientation;
export type ToolbarItemMetadata = BaseToolbar.Root.ItemMetadata;
export type ToolbarProps = BaseToolbar.Root.Props & VariantProps<typeof toolbarVariants>;

export function Toolbar({
  appearance,
  children,
  className,
  size,
  tone,
  ...props
}: ToolbarProps) {
  return (
    <ToolbarStyleProvider size={size} tone={tone}>
      <BaseToolbar.Root
        {...props}
        data-slot="toolbar"
        data-appearance={appearance ?? 'raised'}
        className={mergeStateClassName<BaseToolbar.Root.State>(
          toolbarVariants({ appearance, size, tone }).root(),
          className,
        )}
      >
        {children}
      </BaseToolbar.Root>
    </ToolbarStyleProvider>
  );
}

export type ToolbarGroupState = BaseToolbar.Group.State;
export type ToolbarGroupProps = BaseToolbar.Group.Props;

export function ToolbarGroup({ className, ...props }: ToolbarGroupProps) {
  return (
    <BaseToolbar.Group
      {...props}
      data-slot="toolbar-group"
      className={mergeStateClassName<BaseToolbar.Group.State>(styles.group(), className)}
    />
  );
}

export type ToolbarSeparatorState = BaseToolbar.Separator.State;
export type ToolbarSeparatorProps = BaseToolbar.Separator.Props;

export function ToolbarSeparator({ className, ...props }: ToolbarSeparatorProps) {
  return (
    <BaseToolbar.Separator
      {...props}
      data-slot="toolbar-separator"
      className={mergeStateClassName<BaseToolbar.Separator.State>(
        styles.separator(),
        className,
      )}
    />
  );
}

export type ToolbarButtonState = BaseToolbar.Button.State;
export type ToolbarButtonProps = BaseToolbar.Button.Props &
  VariantProps<typeof toolbarButtonVariants>;

export function ToolbarButton({
  appearance,
  className,
  size,
  tone,
  ...props
}: ToolbarButtonProps) {
  const toolbarStyle = useToolbarStyleContext();
  const resolvedSize = size ?? toolbarStyle?.size;
  const resolvedTone = tone ?? toolbarStyle?.tone;

  return (
    <BaseToolbar.Button
      {...props}
      data-slot="toolbar-button"
      data-appearance={appearance ?? 'ghost'}
      className={mergeStateClassName<BaseToolbar.Button.State>(
        toolbarButtonVariants({
          appearance,
          size: resolvedSize,
          tone: resolvedTone,
        }),
        className,
      )}
    />
  );
}

export type ToolbarInputState = BaseToolbar.Input.State;
export type ToolbarInputProps = BaseToolbar.Input.Props &
  VariantProps<typeof toolbarInputVariants>;

export function ToolbarInput({
  appearance,
  className,
  size,
  tone,
  ...props
}: ToolbarInputProps) {
  const toolbarStyle = useToolbarStyleContext();
  const resolvedSize = size ?? toolbarStyle?.size;
  const resolvedTone = tone ?? toolbarStyle?.tone;

  return (
    <BaseToolbar.Input
      {...props}
      data-slot="toolbar-input"
      data-appearance={appearance ?? 'outline'}
      className={mergeStateClassName<BaseToolbar.Input.State>(
        toolbarInputVariants({
          appearance,
          size: resolvedSize,
          tone: resolvedTone,
        }),
        className,
      )}
    />
  );
}

export type ToolbarLinkState = BaseToolbar.Link.State;
export type ToolbarLinkProps = BaseToolbar.Link.Props &
  VariantProps<typeof toolbarLinkVariants>;

export function ToolbarLink({
  appearance,
  className,
  size,
  tone,
  ...props
}: ToolbarLinkProps) {
  const toolbarStyle = useToolbarStyleContext();
  const resolvedSize = size ?? toolbarStyle?.size;
  const resolvedTone = tone ?? toolbarStyle?.tone;

  return (
    <BaseToolbar.Link
      {...props}
      data-slot="toolbar-link"
      data-appearance={appearance ?? 'plain'}
      className={mergeStateClassName<BaseToolbar.Link.State>(
        toolbarLinkVariants({
          appearance,
          size: resolvedSize,
          tone: resolvedTone,
        }),
        className,
      )}
    />
  );
}
