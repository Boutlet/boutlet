import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerVirtualKeyboardProvider,
} from '~/components/ui/primitives/drawer';
import { useUiTranslation } from '~/lib/i18n';

import type { CommentsShellProps } from './post-comments-dialog';

export function PostCommentsDrawer({
  open,
  onOpenChange,
  onOpenChangeComplete,
  children,
  composer,
  scrollRef,
  finalFocus,
  titleRef,
  composerInputRef,
}: CommentsShellProps) {
  const ui = useUiTranslation();
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(nextOpen) => {
        onOpenChangeComplete?.(nextOpen);
        if (!nextOpen) return;
        const target = composerInputRef.current ?? titleRef.current;
        if (target) focusWithoutViewportShift(target);
      }}
    >
      <DrawerVirtualKeyboardProvider>
        <DrawerPanel
          className="h-[85dvh] data-[swipe-direction=down]:max-h-[85dvh]"
          initialFocus={false}
          finalFocus={finalFocus}
          closeButtonProps={{ label: ui('comments.closeComments_2f310') }}
        >
          <DrawerContent className="overflow-hidden">
            <DrawerHeader className="border-b border-border-subtle pb-4">
              <DrawerTitle ref={titleRef} tabIndex={-1} className="outline-none">
                {ui('comments.comment_6d4e9')}
              </DrawerTitle>
            </DrawerHeader>
            <div
              ref={scrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
            >
              {children}
            </div>
            <DrawerFooter className="block border-t border-border-subtle bg-surface-raised px-3 pt-3">
              {composer}
            </DrawerFooter>
          </DrawerContent>
        </DrawerPanel>
      </DrawerVirtualKeyboardProvider>
    </Drawer>
  );
}

/** iOS pans the visual viewport when focus lands inside a transformed sheet. */
function focusWithoutViewportShift(target: HTMLElement) {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  const previousTransition = target.style.transition;
  const previousTransform = target.style.transform;
  const previousOpacity = target.style.opacity;
  target.style.transition = 'none';
  target.style.opacity = '0';
  target.style.transform = 'translateY(-2000px)';
  try {
    target.focus({ preventScroll: true });
  } finally {
    target.style.opacity = previousOpacity;
    target.style.transform = previousTransform;
    target.style.transition = previousTransition;
  }
}
