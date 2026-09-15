import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import {
  getHomeFeedToolbarMode,
  type HomeFeedToolbarMode,
} from './home-feed-toolbar-scroll';

type ToolbarPosition = {
  mode: HomeFeedToolbarMode;
  animate: boolean;
  height: number;
  top: number;
  left: number;
  width: number;
};

export function useHomeFeedToolbarScroll() {
  const root = useRootScrollStore((state) => state.rootEl);
  const anchorRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<ToolbarPosition>({
    mode: 'inline',
    animate: false,
    height: 0,
    top: 0,
    left: 0,
    width: 0,
  });

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const toolbar = toolbarRef.current;
    if (!root || !anchor || !toolbar) return;

    const getScrollTop = () =>
      Math.max(0, Math.min(root.scrollTop, root.scrollHeight - root.clientHeight));
    let previousScrollTop = getScrollTop();
    let current: ToolbarPosition = {
      mode: 'inline',
      animate: false,
      height: 0,
      top: 0,
      left: 0,
      width: 0,
    };
    let frame = 0;

    const update = () => {
      frame = 0;
      const scrollTop = getScrollTop();
      const anchorRect = anchor.getBoundingClientRect();
      const top = root.getBoundingClientRect().top + root.clientTop;
      const height = toolbar.offsetHeight;
      const mode = getHomeFeedToolbarMode({
        mode: current.mode,
        scrollTop,
        previousScrollTop,
        toolbarTop: anchorRect.top - top + root.scrollTop,
        toolbarHeight: height,
      });
      previousScrollTop = scrollTop;
      const next = { mode, height, top, left: anchorRect.left, width: anchorRect.width };
      // Scrolling the feed should not render the toolbar again on every frame.
      if (
        current.mode !== next.mode ||
        current.height !== next.height ||
        current.top !== next.top ||
        current.left !== next.left ||
        current.width !== next.width
      ) {
        current = { ...next, animate: current.mode !== 'inline' && mode !== 'inline' };
        setPosition(current);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    observer.observe(anchor);
    observer.observe(toolbar);
    root.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [root]);

  const floating = position.mode !== 'inline';
  const style: CSSProperties | undefined = floating
    ? { position: 'fixed', top: position.top, left: position.left, width: position.width }
    : undefined;
  return {
    anchorRef,
    toolbarRef,
    mode: position.mode,
    animate: position.animate,
    anchorStyle: floating ? { height: position.height } : undefined,
    toolbarStyle: style,
  };
}
