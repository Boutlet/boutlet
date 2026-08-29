import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import type { VariantProps } from 'tailwind-variants';

import { mergeStateClassName } from '~/components-v2/utils/merge-state-class-name';

import {
  scrollAreaScrollbarVariants,
  scrollAreaVariants,
  scrollAreaViewportVariants,
} from './scroll-area.variants';

const styles = scrollAreaVariants();

export type ScrollAreaState = BaseScrollArea.Root.State;
export type ScrollAreaProps = BaseScrollArea.Root.Props &
  VariantProps<typeof scrollAreaVariants>;

export function ScrollArea({ className, size, tone, ...props }: ScrollAreaProps) {
  return (
    <BaseScrollArea.Root
      {...props}
      data-slot="scroll-area"
      className={mergeStateClassName<BaseScrollArea.Root.State>(
        scrollAreaVariants({ size, tone }).root(),
        className,
      )}
    />
  );
}

export type ScrollAreaViewportState = BaseScrollArea.Viewport.State;
export type ScrollAreaViewportProps = BaseScrollArea.Viewport.Props &
  VariantProps<typeof scrollAreaViewportVariants>;

export function ScrollAreaViewport({
  className,
  fade,
  ...props
}: ScrollAreaViewportProps) {
  return (
    <BaseScrollArea.Viewport
      {...props}
      data-slot="scroll-area-viewport"
      className={mergeStateClassName<BaseScrollArea.Viewport.State>(
        scrollAreaViewportVariants({ fade }),
        className,
      )}
    />
  );
}

export type ScrollAreaContentState = BaseScrollArea.Content.State;
export type ScrollAreaContentProps = BaseScrollArea.Content.Props;

export function ScrollAreaContent({ className, ...props }: ScrollAreaContentProps) {
  return (
    <BaseScrollArea.Content
      {...props}
      data-slot="scroll-area-content"
      className={mergeStateClassName<BaseScrollArea.Content.State>(
        styles.content(),
        className,
      )}
    />
  );
}

export type ScrollAreaScrollbarState = BaseScrollArea.Scrollbar.State;
export type ScrollAreaScrollbarProps = BaseScrollArea.Scrollbar.Props &
  VariantProps<typeof scrollAreaScrollbarVariants>;

export function ScrollAreaScrollbar({
  className,
  visibility,
  ...props
}: ScrollAreaScrollbarProps) {
  return (
    <BaseScrollArea.Scrollbar
      {...props}
      data-slot="scroll-area-scrollbar"
      className={mergeStateClassName<BaseScrollArea.Scrollbar.State>(
        scrollAreaScrollbarVariants({ visibility }),
        className,
      )}
    />
  );
}

export type ScrollAreaThumbState = BaseScrollArea.Thumb.State;
export type ScrollAreaThumbProps = BaseScrollArea.Thumb.Props;

export function ScrollAreaThumb({ className, ...props }: ScrollAreaThumbProps) {
  return (
    <BaseScrollArea.Thumb
      {...props}
      data-slot="scroll-area-thumb"
      className={mergeStateClassName<BaseScrollArea.Thumb.State>(
        styles.thumb(),
        className,
      )}
    />
  );
}

export type ScrollAreaCornerState = BaseScrollArea.Corner.State;
export type ScrollAreaCornerProps = BaseScrollArea.Corner.Props;

export function ScrollAreaCorner({ className, ...props }: ScrollAreaCornerProps) {
  return (
    <BaseScrollArea.Corner
      {...props}
      data-slot="scroll-area-corner"
      className={mergeStateClassName<BaseScrollArea.Corner.State>(
        styles.corner(),
        className,
      )}
    />
  );
}
