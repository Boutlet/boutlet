import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
} from 'react';

const VirtualItemRetentionContext = createContext<(() => () => void) | null>(null);

/** Retain a mounted virtual row while a stateful child (such as an iframe) is active. */
export function useVirtualItemRetention(active: boolean) {
  const retain = useContext(VirtualItemRetentionContext);
  useLayoutEffect(() => {
    if (active) return retain?.();
  }, [active, retain]);
}

export function VirtualItemRetentionBoundary({
  itemKey,
  retainItem,
  children,
}: {
  itemKey: string;
  retainItem: (key: string) => () => void;
  children: ReactNode;
}) {
  const retain = useCallback(() => retainItem(itemKey), [itemKey, retainItem]);
  return (
    <VirtualItemRetentionContext value={retain}>{children}</VirtualItemRetentionContext>
  );
}
