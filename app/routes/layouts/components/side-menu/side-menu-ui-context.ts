import { createContext, useContext } from 'react';

export type SideMenuVariant = 'sidebar' | 'drawer';

export type SideMenuUiContextValue = {
  variant: SideMenuVariant;
  onDismiss?: () => void;
};

export const SideMenuUiContext = createContext<SideMenuUiContextValue>({
  variant: 'sidebar',
});

export function useSideMenuUi() {
  return useContext(SideMenuUiContext);
}
