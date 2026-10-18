import type { VirtualItem } from '@tanstack/react-virtual';

/** A resize in another lane must not move the card the reader is looking at. */
export class MasonryScrollAnchor {
  private key: VirtualItem['key'] | null = null;
  private expectedScroll: number | null = null;

  reset() {
    this.key = null;
    this.expectedScroll = null;
  }

  expectScroll(top: number) {
    this.expectedScroll = top;
  }

  onScroll(top: number) {
    if (this.expectedScroll !== null && Math.abs(top - this.expectedScroll) <= 1) {
      this.expectedScroll = null;
      return;
    }
    this.reset();
  }

  shouldAdjust(
    resized: VirtualItem,
    items: readonly VirtualItem[],
    scrollOffset: number,
    viewportHeight: number,
  ) {
    const visible = (item: VirtualItem) =>
      item.end > scrollOffset && item.start < scrollOffset + viewportHeight;
    let anchor = items.find((item) => item.key === this.key && visible(item));
    if (!anchor) {
      // Match history restoration's visually first item, irrespective of DOM order.
      for (const item of items) {
        if (
          visible(item) &&
          (!anchor ||
            item.start < anchor.start ||
            (item.start === anchor.start && item.index < anchor.index))
        )
          anchor = item;
      }
      this.key = anchor?.key ?? null;
    }
    // Stable lanes make an earlier same-lane delta exactly the anchor's delta.
    // The anchor's own growth below its top must not pull the viewport along.
    return Boolean(
      anchor && resized.lane === anchor.lane && resized.index < anchor.index,
    );
  }
}

/** CSS smooth scrolling must never animate automatic measurement corrections. */
export function scrollMasonryTo(
  element: Pick<HTMLElement, 'scrollTo'> | null,
  offset: number,
  { adjustments = 0, behavior }: { adjustments?: number; behavior?: ScrollBehavior },
) {
  element?.scrollTo({
    top: offset + adjustments,
    behavior: behavior === 'smooth' ? 'smooth' : 'instant',
  });
}
