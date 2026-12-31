import { create } from 'zustand';

interface HelpStore {
  /** Recorrido guiado de la página abierta; null si la página no tiene uno. */
  startTour: (() => void) | null;
  register: (fn: (() => void) | null) => void;
}

/**
 * Cada página con recorrido (driver.js) registra aquí su función al montarse y la
 * retira al salir. El botón global «Ver guía» del layout solo aparece si hay una.
 */
export const useHelpStore = create<HelpStore>((set) => ({
  startTour: null,
  register: (fn) => set({ startTour: fn }),
}));
