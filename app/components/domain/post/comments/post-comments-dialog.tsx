import type { ReactNode, RefObject } from 'react';

import { Dialog, DialogContent } from '~/components/ui/primitives/dialog';

export type CommentsShellProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  composer: ReactNode;
  scrollRef: (element: HTMLDivElement | null) => void;
  finalFocus: () => HTMLElement | false;
  titleRef: RefObject<HTMLHeadingElement | null>;
};
export function PostCommentsDialog({
  open,
  onOpenChange,
  children,
  composer,
  scrollRef,
  finalFocus,
  titleRef,
}: CommentsShellProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        className="h-[min(860px,88dvh)] gap-0 p-0 t:p-0"
        initialFocus={titleRef}
        finalFocus={finalFocus}
        closeButtonProps={{ label: '댓글 닫기', className: 'right-1.5 top-1.5' }}
      >
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
        >
          {children}
        </div>
        <div className="shrink-0 border-t border-border-subtle bg-surface-raised p-4">
          {composer}
        </div>
      </DialogContent>
    </Dialog>
  );
}
