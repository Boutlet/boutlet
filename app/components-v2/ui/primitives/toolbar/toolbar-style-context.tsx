import { createContext, type ReactNode, useContext } from 'react';
import type { VariantProps } from 'tailwind-variants';

import type { toolbarVariants } from './toolbar.variants';

export type ToolbarStyleOptions = Pick<
  VariantProps<typeof toolbarVariants>,
  'size' | 'tone'
>;

const ToolbarStyleContext = createContext<ToolbarStyleOptions | null>(null);

export type ToolbarStyleProviderProps = ToolbarStyleOptions & {
  children: ReactNode;
};

export function ToolbarStyleProvider({
  children,
  size,
  tone,
}: ToolbarStyleProviderProps) {
  return (
    <ToolbarStyleContext.Provider value={{ size, tone }}>
      {children}
    </ToolbarStyleContext.Provider>
  );
}

export function useToolbarStyleContext() {
  return useContext(ToolbarStyleContext);
}
