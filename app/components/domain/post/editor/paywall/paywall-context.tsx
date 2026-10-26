import { createContext, useContext } from 'react';

export type PaywallEditorActions = {
  enabled: boolean;
  published: boolean;
  disabled: boolean;
  create?: (blockIds?: string[]) => void;
  edit: (blockId: string) => void;
  preview: (blockId: string) => void;
};

/** Optional so legacy documents also render in read-only or unsupported editors. */
export const PaywallEditorContext = createContext<PaywallEditorActions | null>(null);
export const usePaywallEditorContext = () => useContext(PaywallEditorContext);
