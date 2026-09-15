export type HomeFeedToolbarMode = 'inline' | 'hidden' | 'visible';

export function getHomeFeedToolbarMode({
  mode,
  scrollTop,
  previousScrollTop,
  toolbarTop,
  toolbarHeight,
}: {
  mode: HomeFeedToolbarMode;
  scrollTop: number;
  previousScrollTop: number;
  toolbarTop: number;
  toolbarHeight: number;
}): HomeFeedToolbarMode {
  if (scrollTop <= toolbarTop) return 'inline';

  // Keep a revealed toolbar at the top until its original position catches up.
  if (mode === 'visible' && scrollTop <= previousScrollTop) return 'visible';
  if (scrollTop < toolbarTop + toolbarHeight) return 'inline';

  // Reveal only after passing the entire toolbar plus one more toolbar height.
  if (
    scrollTop < previousScrollTop &&
    Math.max(scrollTop, previousScrollTop) >= toolbarTop + toolbarHeight * 2
  ) {
    return 'visible';
  }
  return 'hidden';
}
