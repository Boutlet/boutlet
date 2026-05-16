import { create } from 'zustand';

import type { ChannelCategory, ChannelTopic } from '~/common/channel';

export enum ChannelCreateStep {
  TOPIC = 'topic',
  CATEGORY = 'category',
  FORM = 'form',
  MEMBERS = 'members',
}

// * Channel Store
export interface ChannelStore {
  dialogPage: 'search' | 'create';
  setDialogPage: (page: 'search' | 'create') => void;

  createStep: ChannelCreateStep;
  setCreateStep: (step: ChannelCreateStep) => void;

  selectedTopic: ChannelTopic | null;
  setSelectedTopic: (topic: ChannelTopic | null) => void;

  selectedCategories: ChannelCategory[];
  setSelectedCategories: (categories: ChannelCategory[] | null) => void;
  addSelectedCategory: (category: ChannelCategory) => void;
  removeSelectedCategory: (category: ChannelCategory) => void;
}

export const useChannelStore = create<ChannelStore>((set, _get) => ({
  dialogPage: 'search',
  setDialogPage: (page) => set({ dialogPage: page }),

  createStep: ChannelCreateStep.TOPIC,
  setCreateStep: (step) => set({ createStep: step }),

  selectedTopic: null,
  setSelectedTopic: (topic) => set({ selectedTopic: topic }),

  selectedCategories: [],
  setSelectedCategories: (categories) => set({ selectedCategories: categories }),
  addSelectedCategory: (category) =>
    set((state) => ({ selectedCategories: [...state.selectedCategories, category] })),
  removeSelectedCategory: (category) =>
    set((state) => ({
      selectedCategories: state.selectedCategories.filter((c) => c !== category),
    })),
}));
