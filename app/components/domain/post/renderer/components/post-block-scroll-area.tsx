import type { ReactNode } from 'react';
import { cn } from 'tailwind-variants';

import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '~/components/ui/primitives/scroll-area';

export type PostBlockClip = { maxHeight: number };

/** The document owns the clipping decision; measure this inner content at its natural height. */
export function PostBlockScrollArea({
  children,
  header,
  clip,
  label,
  className,
  measurement = false,
}: {
  children: ReactNode;
  header?: ReactNode;
  clip?: PostBlockClip;
  label: string;
  className?: string;
  measurement?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden',
        clip && 'mask-[linear-gradient(to_bottom,black,black_65%,transparent)]',
        className,
      )}
      style={clip ? { maxHeight: clip.maxHeight } : undefined}
    >
      <div data-post-measure-content="">
        {header}
        {measurement ? (
          <div className="overflow-x-auto">{children}</div>
        ) : (
          <ScrollArea size="sm" tone="neutral" className="rounded-none">
            <ScrollAreaViewport aria-label={label} tabIndex={clip ? -1 : 0}>
              <ScrollAreaContent>{children}</ScrollAreaContent>
            </ScrollAreaViewport>
            <ScrollAreaScrollbar orientation="horizontal">
              <ScrollAreaThumb />
            </ScrollAreaScrollbar>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
