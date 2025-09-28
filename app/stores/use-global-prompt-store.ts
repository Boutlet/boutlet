import { create } from 'zustand';

interface GlobalPromptStore {
  globalPrompt: (text: string) => Promise<void>;
  setGlobalPrompt: (func: (text: string) => Promise<void>) => void;
}

export const useGlobalPromptStore = create<GlobalPromptStore>((set) => ({
  globalPrompt: (_) => Promise.resolve(),
  setGlobalPrompt: (func) => set({ globalPrompt: func }),
}));
