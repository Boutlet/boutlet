import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import { observeHeaderBackAnchor } from './header-back-anchor';

type HeaderBackContextValue = {
  anchor: HTMLElement | null;
  setAnchor: (anchor: HTMLElement | null) => void;
};
const HeaderBackContext = createContext<HeaderBackContextValue | null>(null);

/** Pages explicitly register their in-flow back position; other pages keep the logo. */
export function HeaderBackProvider({ children }: { children: ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const value = useMemo(() => ({ anchor, setAnchor }), [anchor]);
  return (
    <HeaderBackContext.Provider value={value}>{children}</HeaderBackContext.Provider>
  );
}

export function useHeaderBackAnchor() {
  return useContext(HeaderBackContext)?.setAnchor;
}

export function useHeaderBackVisible(enabled: boolean) {
  const anchor = useContext(HeaderBackContext)?.anchor ?? null;
  const root = useRootScrollStore((state) => state.rootEl);
  const [position, setPosition] = useState<{
    anchor: HTMLElement | null;
    root: HTMLElement | null;
    above: boolean;
  }>({ anchor: null, root: null, above: false });

  useLayoutEffect(() => {
    if (!enabled || !root || !anchor) return;
    const stop = observeHeaderBackAnchor(root, anchor, (above) => {
      setPosition({ anchor, root, above });
    });
    return () => {
      stop();
      setPosition((previous) =>
        previous.anchor === anchor && previous.root === root
          ? { anchor: null, root: null, above: false }
          : previous,
      );
    };
  }, [anchor, enabled, root]);

  // A newly mounted page must not reuse the previous page's measured position.
  return (
    enabled &&
    anchor !== null &&
    position.anchor === anchor &&
    position.root === root &&
    position.above
  );
}
