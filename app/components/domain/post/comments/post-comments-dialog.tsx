import type { ReactNode, RefObject } from 'react';

import { Dialog, DialogContent, DialogTitle } from '~/components/ui/primitives/dialog';
import { useUiTranslation } from '~/lib/i18n';

export type CommentsShellProps = {
  open: boolean;
  /** Desktop content can use more viewport height after expanding the post. */
  expanded?: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  children: ReactNode;
  composer: ReactNode;
  scrollRef: (element: HTMLDivElement | null) => void;
  finalFocus: () => HTMLElement | false;
  titleRef: RefObject<HTMLHeadingElement | null>;
  composerInputRef: RefObject<HTMLTextAreaElement | null>;
};
export function PostCommentsDialog({
  open,
  expanded = false,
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
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DialogContent
        size="lg"
        className={`h-auto min-h-[min(520px,calc(100dvh-3rem))] max-w-126 gap-0 p-0 transition-[max-height,translate,scale,opacity,box-shadow] duration-200 t:p-0 ${
          expanded
            ? 'max-h-[min(860px,calc(100dvh-3rem))]'
            : 'max-h-[min(760px,calc(100dvh-3rem))]'
        }`}
        // Resolve after the portal mounts, on every open. Guests have no textarea.
        initialFocus={() => composerInputRef.current ?? titleRef.current ?? false}
        finalFocus={finalFocus}
        closeButtonProps={{
          label: ui('comments.closeComments_2f310'),
          className: 'right-1.5 top-1.5',
        }}
      >
        <DialogTitle ref={titleRef} tabIndex={-1} className="sr-only">
          {ui('comments.postAndComments_99ab1')}
        </DialogTitle>
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
        >
          {children}
        </div>
        <div className="shrink-0 border-t bg-surface-raised p-3">{composer}</div>
      </DialogContent>
    </Dialog>
  );
}
