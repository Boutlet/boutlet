import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

export type SidePanelRouteHandle = { sidePanel: 'page' };

type SidePanelContextValue = {
  container: HTMLDivElement | null;
  setContainer: (container: HTMLDivElement | null) => void;
};

const SidePanelContext = createContext<SidePanelContextValue | null>(null);

export function SidePanelProvider({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const value = useMemo(() => ({ container, setContainer }), [container]);
  return <SidePanelContext.Provider value={value}>{children}</SidePanelContext.Provider>;
}

export function useSidePanelContainer() {
  const value = useContext(SidePanelContext);
  if (!value) throw new Error('SidePanelProvider is required.');
  return value;
}

/** Page content keeps its own data/context and unmounts with the route. */
export function PageSidePanel({ children }: { children: ReactNode }) {
  const { container } = useSidePanelContainer();
  return container ? createPortal(children, container) : null;
}
