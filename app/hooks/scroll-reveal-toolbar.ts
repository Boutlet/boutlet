export type ScrollRevealToolbarMode = 'inline' | 'hidden' | 'visible';

export type ScrollRevealToolbarState = {
  mode: ScrollRevealToolbarMode;
  scrollTop: number;
  upwardScrollDistance: number;
};

const REVEAL_SCROLL_DISTANCE = 16;

export function getScrollRevealToolbarState({
  state,
  scrollTop,
  toolbarTop,
  toolbarHeight,
}: {
  state: ScrollRevealToolbarState;
  scrollTop: number;
  toolbarTop: number;
  toolbarHeight: number;
}): ScrollRevealToolbarState {
  const delta = state.scrollTop - scrollTop;
  // Accumulate slow upward movement, but discard it when the direction reverses.
  const upwardScrollDistance = delta < 0 ? 0 : state.upwardScrollDistance + delta;
  let mode: ScrollRevealToolbarMode = 'hidden';

  if (scrollTop <= toolbarTop) {
    mode = 'inline';
  } else if (state.mode === 'visible' && delta >= 0) {
    // Keep a revealed toolbar at the top until its original position catches up.
    mode = 'visible';
  } else if (scrollTop < toolbarTop + toolbarHeight) {
    mode = 'inline';
  } else if (
    delta > 0 &&
    upwardScrollDistance >= REVEAL_SCROLL_DISTANCE &&
    // Reveal only after passing the entire toolbar plus one more toolbar height.
    scrollTop + upwardScrollDistance >= toolbarTop + toolbarHeight * 2
  ) {
    mode = 'visible';
  }

  return { mode, scrollTop, upwardScrollDistance };
}
