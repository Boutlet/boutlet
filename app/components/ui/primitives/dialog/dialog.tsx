import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import type * as React from 'react';
import type { VariantProps } from 'tailwind-variants';

import { buttonVariants } from '~/components/ui/primitives/button';
import { mergeStateClassName } from '~/components/utils/merge-state-class-name';
import { useUiTranslation } from '~/lib/i18n';

import { dialogVariants } from './dialog.variants';

const styles = dialogVariants();

type DialogButtonVariants = Omit<VariantProps<typeof buttonVariants>, 'loading'>;

export type DialogState = BaseDialog.Root.State;
export type DialogActions = BaseDialog.Root.Actions;
export type DialogChangeEventReason = BaseDialog.Root.ChangeEventReason;
export type DialogChangeEventDetails = BaseDialog.Root.ChangeEventDetails;
export type DialogHandle<Payload = unknown> = BaseDialog.Handle<Payload>;

export const createDialogHandle = BaseDialog.createHandle;

export type DialogProps<Payload = unknown> = BaseDialog.Root.Props<Payload>;

export function Dialog<Payload = unknown>(
  props: DialogProps<Payload>,
): React.JSX.Element {
  return <BaseDialog.Root<Payload> {...props} />;
}

export type DialogTriggerState = BaseDialog.Trigger.State;
export type DialogTriggerProps<Payload = unknown> = BaseDialog.Trigger.Props<Payload> &
  DialogButtonVariants;

export function DialogTrigger<Payload = unknown>({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: DialogTriggerProps<Payload>) {
  return (
    <BaseDialog.Trigger<Payload>
      {...props}
      data-slot="dialog-trigger"
      className={mergeStateClassName<BaseDialog.Trigger.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type DialogPortalState = BaseDialog.Portal.State;
export type DialogPortalProps = BaseDialog.Portal.Props;

export function DialogPortal({ className, ...props }: DialogPortalProps) {
  return (
    <BaseDialog.Portal
      {...props}
      data-slot="dialog-portal"
      className={mergeStateClassName<BaseDialog.Portal.State>(styles.portal(), className)}
    />
  );
}

export type DialogBackdropState = BaseDialog.Backdrop.State;
export type DialogBackdropProps = BaseDialog.Backdrop.Props;

export function DialogBackdrop({ className, ...props }: DialogBackdropProps) {
  return (
    <BaseDialog.Backdrop
      {...props}
      data-slot="dialog-backdrop"
      className={mergeStateClassName<BaseDialog.Backdrop.State>(
        styles.backdrop(),
        className,
      )}
    />
  );
}

export type DialogViewportState = BaseDialog.Viewport.State;
export type DialogViewportProps = BaseDialog.Viewport.Props;

export function DialogViewport({ className, ...props }: DialogViewportProps) {
  return (
    <BaseDialog.Viewport
      {...props}
      data-slot="dialog-viewport"
      className={mergeStateClassName<BaseDialog.Viewport.State>(
        styles.viewport(),
        className,
      )}
    />
  );
}

export type DialogPopupState = BaseDialog.Popup.State;
export type DialogPopupProps = BaseDialog.Popup.Props &
  VariantProps<typeof dialogVariants>;

export function DialogPopup({ appearance, className, size, ...props }: DialogPopupProps) {
  return (
    <BaseDialog.Popup
      {...props}
      data-slot="dialog-popup"
      className={mergeStateClassName<BaseDialog.Popup.State>(
        dialogVariants({ appearance, size }).popup(),
        className,
      )}
    />
  );
}

export type DialogContentProps = DialogPopupProps & {
  /** Props for the generated backdrop. Use explicit parts for custom children. */
  backdropProps?: Omit<DialogBackdropProps, 'children'>;
  /** Props for the generated close icon button. */
  closeButtonProps?: DialogCloseButtonProps;
  /** Props for the generated portal. Use explicit parts for custom children. */
  portalProps?: Omit<DialogPortalProps, 'children'>;
  /** Shows an accessible close icon button inside the popup. */
  showCloseButton?: boolean;
  /** Props for the generated viewport. Use explicit parts for custom children. */
  viewportProps?: Omit<DialogViewportProps, 'children'>;
};

export function DialogContent({
  backdropProps,
  children,
  closeButtonProps,
  portalProps,
  showCloseButton = true,
  viewportProps,
  ...props
}: DialogContentProps) {
  return (
    <DialogPortal {...portalProps}>
      <DialogBackdrop {...backdropProps} />
      <DialogViewport {...viewportProps}>
        <DialogPopup {...props}>
          {children}
          {showCloseButton && <DialogCloseButton {...closeButtonProps} />}
        </DialogPopup>
      </DialogViewport>
    </DialogPortal>
  );
}

export type DialogHeaderProps = React.ComponentPropsWithoutRef<'div'>;

export function DialogHeader({ className, ...props }: DialogHeaderProps) {
  return (
    <div {...props} data-slot="dialog-header" className={styles.header({ className })} />
  );
}

export type DialogTitleState = BaseDialog.Title.State;
export type DialogTitleProps = BaseDialog.Title.Props;

export function DialogTitle({ className, ...props }: DialogTitleProps) {
  return (
    <BaseDialog.Title
      {...props}
      data-slot="dialog-title"
      className={mergeStateClassName<BaseDialog.Title.State>(styles.title(), className)}
    />
  );
}

export type DialogDescriptionState = BaseDialog.Description.State;
export type DialogDescriptionProps = BaseDialog.Description.Props;

export function DialogDescription({ className, ...props }: DialogDescriptionProps) {
  return (
    <BaseDialog.Description
      {...props}
      data-slot="dialog-description"
      className={mergeStateClassName<BaseDialog.Description.State>(
        styles.description(),
        className,
      )}
    />
  );
}

export type DialogBodyProps = React.ComponentPropsWithoutRef<'div'>;

export function DialogBody({ className, ...props }: DialogBodyProps) {
  return (
    <div {...props} data-slot="dialog-body" className={styles.body({ className })} />
  );
}

export type DialogFooterProps = React.ComponentPropsWithoutRef<'div'>;

export function DialogFooter({ className, ...props }: DialogFooterProps) {
  return (
    <div {...props} data-slot="dialog-footer" className={styles.footer({ className })} />
  );
}

export type DialogCloseState = BaseDialog.Close.State;
export type DialogCloseProps = BaseDialog.Close.Props & DialogButtonVariants;

export function DialogClose({
  appearance,
  className,
  size,
  tone,
  iconOnly,
  ...props
}: DialogCloseProps) {
  return (
    <BaseDialog.Close
      {...props}
      data-slot="dialog-close"
      className={mergeStateClassName<BaseDialog.Close.State>(
        buttonVariants({ appearance, size, tone, iconOnly }).base(),
        className,
      )}
    />
  );
}

export type DialogCloseButtonProps = BaseDialog.Close.Props & {
  /** Accessible name used when the default icon is rendered. */
  label?: string;
};

export function DialogCloseButton({
  children,
  className,
  label,
  ...props
}: DialogCloseButtonProps) {
  const ui = useUiTranslation();
  return (
    <BaseDialog.Close
      {...props}
      data-slot="dialog-close-button"
      className={mergeStateClassName<BaseDialog.Close.State>(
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
    </BaseDialog.Close>
  );
}
