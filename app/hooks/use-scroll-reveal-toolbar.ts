import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import {
  getScrollRevealToolbarState,
  type ScrollRevealToolbarMode,
  type ScrollRevealToolbarState,
} from './scroll-reveal-toolbar';

type ToolbarPosition = {
  mode: ScrollRevealToolbarMode;
  animate: boolean;
  height: number;
  top: number;
  left: number;
  width: number;
  insetLeft: number;
  insetRight: number;
};

export function useScrollRevealToolbar() {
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
    insetLeft: 0,
    insetRight: 0,
  });

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const toolbar = toolbarRef.current;
    const main = anchor?.closest('main');
    if (!root || !anchor || !toolbar) return;

    const getScrollTop = () =>
      Math.max(0, Math.min(root.scrollTop, root.scrollHeight - root.clientHeight));
    let scrollState: ScrollRevealToolbarState = {
      mode: 'inline',
      scrollTop: getScrollTop(),
      upwardScrollDistance: 0,
    };
    let current: ToolbarPosition = {
      mode: 'inline',
      animate: false,
      height: 0,
      top: 0,
      left: 0,
      width: 0,
      insetLeft: 0,
      insetRight: 0,
    };
    let frame = 0;

    const update = () => {
      frame = 0;
      const scrollTop = getScrollTop();
      const anchorRect = anchor.getBoundingClientRect();
      const mainRect = main?.getBoundingClientRect() ?? anchorRect;
      const top = root.getBoundingClientRect().top + root.clientTop;
      const height = toolbar.offsetHeight;
      scrollState = getScrollRevealToolbarState({
        state: scrollState,
        scrollTop,
        toolbarTop: anchorRect.top - top + root.scrollTop,
        toolbarHeight: height,
      });
      const { mode } = scrollState;
      // The floating surface fills main; its controls keep their in-flow alignment.
      const next = {
        mode,
        height,
        top,
        left: mainRect.left,
        width: mainRect.width,
        insetLeft: anchorRect.left - mainRect.left,
        insetRight: mainRect.right - anchorRect.right,
      };
      // Scrolling the page should not render the toolbar again on every frame.
      if (
        current.mode !== next.mode ||
        current.height !== next.height ||
        current.top !== next.top ||
        current.left !== next.left ||
        current.width !== next.width ||
        current.insetLeft !== next.insetLeft ||
        current.insetRight !== next.insetRight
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
    if (main) observer.observe(main);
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
    ? {
        position: 'fixed',
        top: position.top,
        left: position.left,
        width: position.width,
        paddingLeft: `calc(${position.insetLeft}px + var(--spacing) * 3)`,
        paddingRight: `calc(${position.insetRight}px + var(--spacing) * 3)`,
      }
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
