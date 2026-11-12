import { type ReactNode, useSyncExternalStore } from 'react';
import { cn } from 'tailwind-variants';

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerVirtualKeyboardProvider,
} from '~/components/ui/primitives/drawer';
import { MediaQuery } from '~/hooks/use-media-query';

const subscribeMobile = (listener: () => void) => {
  const query = window.matchMedia(MediaQuery.MOBILE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
const mobileSnapshot = () => window.matchMedia(MediaQuery.MOBILE).matches;
const serverSnapshot = () => false;

/** Shared focus-managed BUI shells. The local form lives above the responsive
 * shell, so changing orientation does not discard an unfinished price entry. */
export function PaywallOverlay({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = 'md',
  responsiveDrawer = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg';
  responsiveDrawer?: boolean;
}) {
  const mobile = useSyncExternalStore(subscribeMobile, mobileSnapshot, serverSnapshot);
  if (mobile || responsiveDrawer) {
    const panel = (
      <DrawerPanel
        showGrip={mobile}
        className={
          responsiveDrawer
            ? 'data-[swipe-direction=down]:h-[96dvh] data-[swipe-direction=down]:max-h-[96dvh] t:data-[swipe-direction=right]:w-[42rem] d:data-[swipe-direction=right]:w-[42rem]'
            : 'data-[swipe-direction=down]:max-h-[92dvh]'
        }
      >
        <DrawerContent className="overflow-hidden">
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description && <DrawerDescription>{description}</DrawerDescription>}
          </DrawerHeader>
          <DrawerBody
            className={cn(
              'min-h-0 overflow-y-auto overscroll-contain',
              responsiveDrawer && 'scroll-stable',
            )}
          >
            {children}
          </DrawerBody>
          {footer && (
            <DrawerFooter className="border-t border-border-subtle">
              {footer}
            </DrawerFooter>
          )}
        </DrawerContent>
      </DrawerPanel>
    );
    return (
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
        swipeDirection={mobile ? 'down' : 'right'}
      >
        {responsiveDrawer ? (
          <DrawerVirtualKeyboardProvider>{panel}</DrawerVirtualKeyboardProvider>
        ) : (
          panel
        )}
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size={size} className="max-h-[calc(100dvh-3rem)]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {/* Leave room inside the scroll clip for field focus rings. */}
        <DialogBody className="-mx-1 min-h-0 overflow-y-auto overscroll-contain px-1 py-1">
          {children}
        </DialogBody>
        {footer && (
          <DialogFooter className="shrink-0 border-t border-border-subtle pt-4">
            {footer}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
