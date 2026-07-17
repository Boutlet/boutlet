import { Dialog as BaseDialog } from '@base-ui/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { XIcon } from 'lucide-react';
import * as React from 'react';

import { cn } from '~/lib/utils';

function Dialog({ ...props }: React.ComponentProps<typeof BaseDialog.Root>) {
  return <BaseDialog.Root data-slot="dialog" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof BaseDialog.Portal>) {
  return <BaseDialog.Portal data-slot="dialog-portal" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof BaseDialog.Trigger>) {
  return <BaseDialog.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Backdrop>) {
  return (
    <BaseDialog.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 bg-black/50 transition-all duration-100 data-ending-style:opacity-0 data-ending-style:duration-175 data-starting-style:opacity-0',
        className,
      )}
      {...props}
    />
  );
}

const dialogContentVariants = cva('nested-dialogs', {
  variants: {
    variant: {
      default: cn(
        'fixed z-50 grid w-full bg-popover text-popover-foreground sm:max-w-[calc(100%-2rem)]',
        'gap-4 rounded-lg border p-6 shadow-lg outline-none sm:max-w-lg',
        'bottom-0 w-full sm:top-[50%] sm:bottom-auto sm:left-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%]',
        'duration-100 data-ending-style:duration-175',
        'data-starting-style:translate-y-full data-starting-style:opacity-0',
        'data-ending-style:translate-y-full data-ending-style:opacity-0',
        'data-starting-style:sm:translate-y-[-50%] data-starting-style:sm:scale-95',
        'data-ending-style:sm:translate-y-[-50%] data-ending-style:sm:scale-95',
      ),
      fullscreen: cn(
        'fixed inset-0 z-50',
        'h-dvh w-dvw max-w-none',
        'bg-transparent text-popover-foreground',
        'rounded-none border-none p-0 shadow-none outline-none',
        'origin-center duration-100 data-ending-style:duration-175',
        'data-starting-style:scale-98 data-starting-style:opacity-0',
        'data-ending-style:scale-98 data-ending-style:opacity-0',
      ),
    },
  },
  defaultVariants: { variant: 'default' },
});

interface DialogContentProps
  extends
    VariantProps<typeof dialogContentVariants>,
    React.ComponentProps<typeof BaseDialog.Popup> {
  showCloseButton?: boolean;
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  variant,
  ...props
}: DialogContentProps) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay onClick={(e) => e.stopPropagation()} />
      <BaseDialog.Popup
        data-slot="dialog-content"
        className={cn(dialogContentVariants({ variant, className }))}
        {...props}
      >
        {children}

        {showCloseButton && variant !== 'fullscreen' && (
          <BaseDialog.Close className="absolute top-4 right-4 rounded-xs text-muted-foreground opacity-50 ring-offset-popover transition-opacity hover:opacity-100 focus:ring-[3px] focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
            <XIcon />
            <span className="sr-only">Close</span>
          </BaseDialog.Close>
        )}
      </BaseDialog.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
