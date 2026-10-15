import { Drawer as BaseDrawer } from '@base-ui/react/drawer';
import { XIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { buttonVariants } from '~/components/ui/primitives/button';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import { drawerVariants } from './drawer.variants';

const styles = drawerVariants();

type DrawerButtonVariants = Omit<VariantProps<typeof buttonVariants>, 'loading'>;

export type DrawerState = BaseDrawer.Root.State;
export type DrawerActions = BaseDrawer.Root.Actions;
export type DrawerChangeEventReason = BaseDrawer.Root.ChangeEventReason;
export type DrawerChangeEventDetails = BaseDrawer.Root.ChangeEventDetails;
export type DrawerSnapPoint = BaseDrawer.Root.SnapPoint;
export type DrawerSnapPointChangeEventReason = BaseDrawer.Root.SnapPointChangeEventReason;
export type DrawerSnapPointChangeEventDetails =
  BaseDrawer.Root.SnapPointChangeEventDetails;
export type DrawerHandle<Payload = unknown> = BaseDrawer.Handle<Payload>;

export const createDrawerHandle = BaseDrawer.createHandle;

export type DrawerProps<Payload = unknown> = BaseDrawer.Root.Props<Payload>;

export function Drawer<Payload = unknown>(
  props: DrawerProps<Payload>,
): React.JSX.Element {
  return <BaseDrawer.Root<Payload> {...props} />;
}

export type DrawerProviderState = BaseDrawer.Provider.State;
export type DrawerProviderProps = BaseDrawer.Provider.Props;

export function DrawerProvider(props: DrawerProviderProps) {
  return <BaseDrawer.Provider {...props} />;
}

export type DrawerTriggerState = BaseDrawer.Trigger.State;
export type DrawerTriggerProps<Payload = unknown> = BaseDrawer.Trigger.Props<Payload> &
  DrawerButtonVariants;

export function DrawerTrigger<Payload = unknown>({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: DrawerTriggerProps<Payload>) {
  return (
    <BaseDrawer.Trigger<Payload>
      {...props}
      data-slot="drawer-trigger"
      className={mergeStateClassName<BaseDrawer.Trigger.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type DrawerPortalState = BaseDrawer.Portal.State;
export type DrawerPortalProps = BaseDrawer.Portal.Props;

export function DrawerPortal({ className, ...props }: DrawerPortalProps) {
  return (
    <BaseDrawer.Portal
      {...props}
      data-slot="drawer-portal"
      className={mergeStateClassName<BaseDrawer.Portal.State>(styles.portal(), className)}
    />
  );
}

export type DrawerBackdropState = BaseDrawer.Backdrop.State;
export type DrawerBackdropProps = BaseDrawer.Backdrop.Props;

export function DrawerBackdrop({ className, ...props }: DrawerBackdropProps) {
  return (
    <BaseDrawer.Backdrop
      {...props}
      data-slot="drawer-backdrop"
      className={mergeStateClassName<BaseDrawer.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type DrawerViewportState = BaseDrawer.Viewport.State;
export type DrawerViewportProps = BaseDrawer.Viewport.Props;

export function DrawerViewport({ className, ...props }: DrawerViewportProps) {
  return (
    <BaseDrawer.Viewport
      {...props}
      data-slot="drawer-viewport"
      className={mergeStateClassName<BaseDrawer.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type DrawerPopupState = BaseDrawer.Popup.State;
export type DrawerPopupProps = BaseDrawer.Popup.Props &
  VariantProps<typeof drawerVariants>;

export function DrawerPopup({ appearance, className, ...props }: DrawerPopupProps) {
  return (
    <BaseDrawer.Popup
      {...props}
      data-slot="drawer-popup"
      className={mergeStateClassName<BaseDrawer.Popup.State>(
        drawerVariants({ appearance }).popup(),
        className,
      )}
    />
  );
}

export type DrawerPanelProps = DrawerPopupProps & {
  /** Props for the generated backdrop. Use explicit parts for custom children. */
  backdropProps?: Omit<DrawerBackdropProps, 'children'>;
  /** Props for the generated close icon button. */
  closeButtonProps?: DrawerCloseButtonProps;
  /** Props for the generated grip. */
  gripProps?: DrawerGripProps;
  /** Props for the generated portal. Use explicit parts for custom children. */
  portalProps?: Omit<DrawerPortalProps, 'children'>;
  /** Shows an accessible close icon button inside the popup. */
  showCloseButton?: boolean;
  /** Shows the drag handle. Bottom/top drawers get a horizontal bar; left/right drawers get a vertical bar. Defaults to true. */
  showGrip?: boolean;
  /** Props for the generated viewport. Use explicit parts for custom children. */
  viewportProps?: Omit<DrawerViewportProps, 'children'>;
};

export function DrawerPanel({
  backdropProps,
  children,
  closeButtonProps,
  gripProps,
  portalProps,
  showCloseButton = true,
  showGrip = true,
  viewportProps,
  ...props
}: DrawerPanelProps) {
  return (
    <DrawerPortal {...portalProps}>
      <DrawerBackdrop {...backdropProps} />
      <DrawerViewport {...viewportProps}>
        <DrawerPopup {...props}>
          {showGrip && <DrawerGrip {...gripProps} />}
          {children}
          {showCloseButton && <DrawerCloseButton {...closeButtonProps} />}
        </DrawerPopup>
      </DrawerViewport>
    </DrawerPortal>
  );
}

export type DrawerGripProps = React.ComponentPropsWithoutRef<'span'>;

export function DrawerGrip({ className, ...props }: DrawerGripProps) {
  return (
    <span
      {...props}
      data-slot="drawer-grip"
      aria-hidden="true"
      className={styles.grip({ className })}
    />
  );
}

export type DrawerContentState = BaseDrawer.Content.State;
export type DrawerContentProps = BaseDrawer.Content.Props;

export function DrawerContent({ className, ...props }: DrawerContentProps) {
  return (
    <BaseDrawer.Content
      {...props}
      data-slot="drawer-content"
      className={mergeStateClassName<BaseDrawer.Content.State>(
        styles.content(),
        className,
      )}
    />
  );
}

export type DrawerHeaderProps = React.ComponentPropsWithoutRef<'div'>;

export function DrawerHeader({ className, ...props }: DrawerHeaderProps) {
  return (
    <div {...props} data-slot="drawer-header" className={styles.header({ className })} />
  );
}

export type DrawerTitleState = BaseDrawer.Title.State;
export type DrawerTitleProps = BaseDrawer.Title.Props;

export function DrawerTitle({ className, ...props }: DrawerTitleProps) {
  return (
    <BaseDrawer.Title
      {...props}
      data-slot="drawer-title"
      className={mergeStateClassName<BaseDrawer.Title.State>(styles.title(), className)}
    />
  );
}

export type DrawerDescriptionState = BaseDrawer.Description.State;
export type DrawerDescriptionProps = BaseDrawer.Description.Props;

export function DrawerDescription({ className, ...props }: DrawerDescriptionProps) {
  return (
    <BaseDrawer.Description
      {...props}
      data-slot="drawer-description"
      className={mergeStateClassName<BaseDrawer.Description.State>(
        styles.description(),
        className,
      )}
    />
  );
}

export type DrawerBodyProps = React.ComponentPropsWithoutRef<'div'>;

export function DrawerBody({ className, ...props }: DrawerBodyProps) {
  return (
    <div {...props} data-slot="drawer-body" className={styles.body({ className })} />
  );
}

export type DrawerFooterProps = React.ComponentPropsWithoutRef<'div'>;

export function DrawerFooter({ className, ...props }: DrawerFooterProps) {
  return (
    <div {...props} data-slot="drawer-footer" className={styles.footer({ className })} />
  );
}

export type DrawerCloseState = BaseDrawer.Close.State;
export type DrawerCloseProps = BaseDrawer.Close.Props & DrawerButtonVariants;

export function DrawerClose({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: DrawerCloseProps) {
  return (
    <BaseDrawer.Close
      {...props}
      data-slot="drawer-close"
      className={mergeStateClassName<BaseDrawer.Close.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type DrawerCloseButtonProps = BaseDrawer.Close.Props & {
  /** Accessible name used when the default icon is rendered. */
  label?: string;
};

export function DrawerCloseButton({
  children,
  className,
  label,
  ...props
}: DrawerCloseButtonProps) {
  const ui = useUiTranslation();
  return (
    <BaseDrawer.Close
      {...props}
      data-slot="drawer-close-button"
      className={mergeStateClassName<BaseDrawer.Close.State>(
        styles.closeButton(),
        className,
      )}
    >
      {children === undefined ? (
        <>
          <XIcon aria-hidden="true" />
          <span className="sr-only">{label ?? ui('shared.close')}</span>
        </>
      ) : (
        children
      )}
    </BaseDrawer.Close>
  );
}

export type DrawerSwipeAreaState = BaseDrawer.SwipeArea.State;
export type DrawerSwipeAreaProps = BaseDrawer.SwipeArea.Props;

export function DrawerSwipeArea({ className, ...props }: DrawerSwipeAreaProps) {
  return (
    <BaseDrawer.SwipeArea
      {...props}
      data-slot="drawer-swipe-area"
      className={mergeStateClassName<BaseDrawer.SwipeArea.State>(
        styles.swipeArea(),
        className,
      )}
    />
  );
}

export type DrawerIndentState = BaseDrawer.Indent.State;
export type DrawerIndentProps = BaseDrawer.Indent.Props;

export function DrawerIndent({ className, ...props }: DrawerIndentProps) {
  return (
    <BaseDrawer.Indent
      {...props}
      data-slot="drawer-indent"
      className={mergeStateClassName<BaseDrawer.Indent.State>(styles.indent(), className)}
    />
  );
}

export type DrawerIndentBackgroundState = BaseDrawer.IndentBackground.State;
export type DrawerIndentBackgroundProps = BaseDrawer.IndentBackground.Props;

export function DrawerIndentBackground({
  className,
  ...props
}: DrawerIndentBackgroundProps) {
  return (
    <BaseDrawer.IndentBackground
      {...props}
      data-slot="drawer-indent-background"
      className={mergeStateClassName<BaseDrawer.IndentBackground.State>(
        styles.indentBackground(),
        className,
      )}
    />
  );
}

export type DrawerVirtualKeyboardProviderState = BaseDrawer.VirtualKeyboardProvider.State;
export type DrawerVirtualKeyboardProviderProps = BaseDrawer.VirtualKeyboardProvider.Props;

export function DrawerVirtualKeyboardProvider(props: DrawerVirtualKeyboardProviderProps) {
  return <BaseDrawer.VirtualKeyboardProvider {...props} />;
}
