import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerPanel,
  DrawerTitle,
  DrawerVirtualKeyboardProvider,
} from '~/components/ui/primitives/drawer';

import type { CommentsShellProps } from './post-comments-dialog';

export function PostCommentsDrawer({
  open,
  onOpenChange,
  children,
  composer,
  scrollRef,
  finalFocus,
  titleRef,
  composerInputRef,
}: CommentsShellProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerVirtualKeyboardProvider>
        <DrawerPanel
          className="h-[85dvh] data-[swipe-direction=down]:max-h-[85dvh]"
          initialFocus={() => composerInputRef.current ?? titleRef.current ?? false}
          finalFocus={finalFocus}
          closeButtonProps={{ label: '댓글 닫기' }}
        >
          <DrawerContent className="overflow-hidden">
            <DrawerHeader className="border-b border-border-subtle pb-4">
              <DrawerTitle ref={titleRef} tabIndex={-1} className="outline-none">
                댓글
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
