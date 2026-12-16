import { create } from 'zustand';

type Panel = 'cart' | 'menu';

type UiState = {
  /** The slide-in panel that's open, if any. */
  panel: Panel | null;
  open: (panel: Panel) => void;
  close: () => void;
};

export const useUiStore = create<UiState>()((set) => ({
  panel: null,
  open: (panel) => set({ panel }),
  close: () => set({ panel: null }),
}));
