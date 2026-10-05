import type { CSSProperties } from 'react';

import type { ScrollRevealToolbarMode } from '~/hooks/scroll-reveal-toolbar';

export type HeaderBackNavigation = {
  entryKey: string;
  pendingObserved: boolean;
  toolbar: {
    mode: ScrollRevealToolbarMode;
    animate: boolean;
    anchorStyle?: CSSProperties;
    toolbarStyle?: CSSProperties;
  };
};

/** Retain the clicked header until the destination commits or navigation is canceled. */
export function reconcileHeaderBackNavigation(
  pending: HeaderBackNavigation | null,
  entryKey: string,
  isNavigating: boolean,
): HeaderBackNavigation | null {
  if (!pending || pending.entryKey !== entryKey) return null;
  if (isNavigating) {
    return pending.pendingObserved ? pending : { ...pending, pendingObserved: true };
  }
  // The click precedes the router's pending update. Its initial idle is not completion.
  return pending.pendingObserved ? null : pending;
}
