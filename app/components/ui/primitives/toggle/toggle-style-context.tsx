import { createContext, type ReactNode, useContext } from 'react';
import type { VariantProps } from 'tailwind-variants';

import type { toggleVariants } from './toggle.variants';

export type ToggleStyleOptions = Pick<
  VariantProps<typeof toggleVariants>,
  'appearance' | 'size' | 'tone'
>;

const ToggleStyleContext = createContext<ToggleStyleOptions | null>(null);

export type ToggleStyleProviderProps = ToggleStyleOptions & {
  children: ReactNode;
};

export function ToggleStyleProvider({
  appearance,
  children,
  size,
  tone,
}: ToggleStyleProviderProps) {
  return (
    <ToggleStyleContext.Provider value={{ appearance, size, tone }}>
      {children}
    </ToggleStyleContext.Provider>
  );
}

export function useToggleStyleContext() {
  return useContext(ToggleStyleContext);
}
