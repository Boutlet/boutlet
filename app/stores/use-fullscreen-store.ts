import { create } from 'zustand';

// * Fullscreen Store
export interface FullscreenStore {
  fullscreen: boolean;
  setFullscreen: (fullscreen: boolean) => void;
  fullscreenSrc: string | null;
  setFullscreenSrc: (fullscreenSrc: string | null) => void;
  fullscreenFileId: string | null;
  setFullscreenFileId: (fullscreenFileId: string | null) => void;

  handleImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
}

export const useFullscreenStore = create<FullscreenStore>((set, _get) => ({
  fullscreen: false,
  setFullscreen: (fullscreen) => set({ fullscreen }),
  fullscreenSrc: null,
  setFullscreenSrc: (fullscreenSrc) => set({ fullscreenSrc }),
  fullscreenFileId: null,
  setFullscreenFileId: (fullscreenFileId) => set({ fullscreenFileId }),

  handleImageClick: ({ url, fileId }) => {
    set({
      fullscreen: true,
      fullscreenSrc: url,
      fullscreenFileId: fileId,
    });
  },
}));
