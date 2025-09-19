import { create } from 'zustand';

import { OrderBy } from '~/common/constants';
import type { Network } from '~/common/network';

// * MobileFilter Store
interface MobileFilterStore {
  open: boolean;
  handleOpenChange: (isOpen: boolean) => void;
  orderBy: OrderBy;
  handleOrderByChange: (orderBy: OrderBy) => void;
  keyword: string;
  handleKeywordChange: (text: string) => void;
  networks: Network[];
  handleNetworksChange: (networks: Network[]) => void;
}

export const useMobileFilterStore = create<MobileFilterStore>((set) => ({
  open: false,
  handleOpenChange: (isOpen) => set({ open: isOpen }),
  orderBy: OrderBy.TRENDING,
  handleOrderByChange: (orderBy) => set({ orderBy }),
  keyword: '',
  handleKeywordChange: (text) => set({ keyword: text }),
  networks: [],
  handleNetworksChange: (networks) => set({ networks }),
}));
