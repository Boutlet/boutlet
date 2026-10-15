import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { CircleAlertIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { buttonVariants } from '~/components/ui/primitives/button';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';

import { alertDialogVariants } from './alert-dialog.variants';

const styles = alertDialogVariants();

type AlertDialogButtonVariants = Omit<VariantProps<typeof buttonVariants>, 'loading'>;

export type AlertDialogState = BaseAlertDialog.Root.State;
export type AlertDialogActions = BaseAlertDialog.Root.Actions;
export type AlertDialogChangeEventReason = BaseAlertDialog.Root.ChangeEventReason;
export type AlertDialogChangeEventDetails = BaseAlertDialog.Root.ChangeEventDetails;
export type AlertDialogHandle<Payload = unknown> = BaseAlertDialog.Handle<Payload>;

export const createAlertDialogHandle = BaseAlertDialog.createHandle;

export type AlertDialogProps<Payload = unknown> = BaseAlertDialog.Root.Props<Payload>;

export function AlertDialog<Payload = unknown>(
  props: AlertDialogProps<Payload>,
): React.JSX.Element {
  return <BaseAlertDialog.Root<Payload> {...props} />;
}

export type AlertDialogTriggerState = BaseAlertDialog.Trigger.State;
export type AlertDialogTriggerProps<Payload = unknown> =
  BaseAlertDialog.Trigger.Props<Payload> & AlertDialogButtonVariants;

export function AlertDialogTrigger<Payload = unknown>({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: AlertDialogTriggerProps<Payload>) {
  return (
    <BaseAlertDialog.Trigger<Payload>
      {...props}
      data-slot="alert-dialog-trigger"
      className={mergeStateClassName<BaseAlertDialog.Trigger.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type AlertDialogPortalState = BaseAlertDialog.Portal.State;
export type AlertDialogPortalProps = BaseAlertDialog.Portal.Props;

export function AlertDialogPortal({ className, ...props }: AlertDialogPortalProps) {
  return (
    <BaseAlertDialog.Portal
      {...props}
      data-slot="alert-dialog-portal"
      className={mergeStateClassName<BaseAlertDialog.Portal.State>(
        styles.portal(),
        className,
      )}
    />
  );
}

export type AlertDialogBackdropState = BaseAlertDialog.Backdrop.State;
export type AlertDialogBackdropProps = BaseAlertDialog.Backdrop.Props;

export function AlertDialogBackdrop({ className, ...props }: AlertDialogBackdropProps) {
  return (
    <BaseAlertDialog.Backdrop
      {...props}
      data-slot="alert-dialog-backdrop"
      className={mergeStateClassName<BaseAlertDialog.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type AlertDialogViewportState = BaseAlertDialog.Viewport.State;
export type AlertDialogViewportProps = BaseAlertDialog.Viewport.Props;

export function AlertDialogViewport({ className, ...props }: AlertDialogViewportProps) {
  return (
    <BaseAlertDialog.Viewport
      {...props}
      data-slot="alert-dialog-viewport"
      className={mergeStateClassName<BaseAlertDialog.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type AlertDialogPopupState = BaseAlertDialog.Popup.State;
export type AlertDialogPopupProps = BaseAlertDialog.Popup.Props &
  VariantProps<typeof alertDialogVariants>;

export function AlertDialogPopup({
  appearance,
  className,
  size,
  tone,
  ...props
}: AlertDialogPopupProps) {
  return (
    <BaseAlertDialog.Popup
      {...props}
      data-slot="alert-dialog-popup"
      className={mergeStateClassName<BaseAlertDialog.Popup.State>(
        alertDialogVariants({ appearance, size, tone }).popup(),
        className,
      )}
    />
  );
}

export type AlertDialogContentProps = AlertDialogPopupProps & {
  /** Props for the generated backdrop. Use explicit parts for custom children. */
  backdropProps?: Omit<AlertDialogBackdropProps, 'children'>;
  /** Props for the generated portal. Use explicit parts for custom children. */
  portalProps?: Omit<AlertDialogPortalProps, 'children'>;
  /** Props for the generated viewport. Use explicit parts for custom children. */
  viewportProps?: Omit<AlertDialogViewportProps, 'children'>;
};

export function AlertDialogContent({
  backdropProps,
  portalProps,
  viewportProps,
  ...props
}: AlertDialogContentProps) {
  return (
    <AlertDialogPortal {...portalProps}>
      <AlertDialogBackdrop {...backdropProps} />
      <AlertDialogViewport {...viewportProps}>
        <AlertDialogPopup {...props} />
      </AlertDialogViewport>
    </AlertDialogPortal>
  );
}

export type AlertDialogHeaderProps = React.ComponentPropsWithoutRef<'div'>;

export function AlertDialogHeader({ className, ...props }: AlertDialogHeaderProps) {
  return (
    <div
      {...props}
      data-slot="alert-dialog-header"
      className={styles.header({ className })}
    />
  );
}

export type AlertDialogIconProps = React.ComponentPropsWithoutRef<'span'>;

export function AlertDialogIcon({ children, className, ...props }: AlertDialogIconProps) {
  return (
    <span
      {...props}
      data-slot="alert-dialog-icon"
      aria-hidden="true"
      className={styles.icon({ className })}
    >
      {children === undefined ? <CircleAlertIcon /> : children}
    </span>
  );
}

export type AlertDialogHeadingProps = React.ComponentPropsWithoutRef<'div'>;

export function AlertDialogHeading({ className, ...props }: AlertDialogHeadingProps) {
  return (
    <div
      {...props}
      data-slot="alert-dialog-heading"
      className={styles.heading({ className })}
    />
  );
}

export type AlertDialogTitleState = BaseAlertDialog.Title.State;
export type AlertDialogTitleProps = BaseAlertDialog.Title.Props;

export function AlertDialogTitle({ className, ...props }: AlertDialogTitleProps) {
  return (
    <BaseAlertDialog.Title
      {...props}
      data-slot="alert-dialog-title"
      className={mergeStateClassName<BaseAlertDialog.Title.State>(
        styles.title(),
        className,
      )}
    />
  );
}

export type AlertDialogDescriptionState = BaseAlertDialog.Description.State;
export type AlertDialogDescriptionProps = BaseAlertDialog.Description.Props;

export function AlertDialogDescription({
  className,
  ...props
}: AlertDialogDescriptionProps) {
  return (
    <BaseAlertDialog.Description
      {...props}
      data-slot="alert-dialog-description"
      className={mergeStateClassName<BaseAlertDialog.Description.State>(
        styles.description(),
        className,
      )}
    />
  );
}

export type AlertDialogFooterProps = React.ComponentPropsWithoutRef<'div'>;

export function AlertDialogFooter({ className, ...props }: AlertDialogFooterProps) {
  return (
    <div
      {...props}
      data-slot="alert-dialog-footer"
      className={styles.footer({ className })}
    />
  );
}

export type AlertDialogCloseState = BaseAlertDialog.Close.State;
export type AlertDialogCloseProps = BaseAlertDialog.Close.Props &
  AlertDialogButtonVariants;

export function AlertDialogClose({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: AlertDialogCloseProps) {
  return (
    <BaseAlertDialog.Close
      {...props}
      data-slot="alert-dialog-close"
      className={mergeStateClassName<BaseAlertDialog.Close.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}
