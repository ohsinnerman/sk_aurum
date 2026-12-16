"use client";

import { create } from "zustand";

/** Global UI state shared by Header, MenuOverlay, Preloader and hero reveals. */
interface UiState {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  toggleMenu: () => void;
  /** True once the preloader has finished, been skipped, or was never needed. */
  preloaderDone: boolean;
  setPreloaderDone: (done: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
  preloaderDone: false,
  setPreloaderDone: (preloaderDone) => set({ preloaderDone }),
}));
