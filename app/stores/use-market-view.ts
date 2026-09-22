import { create } from 'zustand';

export type MarketLayout = 'list' | 'grid';

// Keep presentation choices separate from the paginated market query.
export const useMarketView = create<{
  layout: MarketLayout;
  setLayout: (layout: MarketLayout) => void;
}>((set) => ({
  layout: 'grid',
  setLayout: (layout) => set({ layout }),
}));
