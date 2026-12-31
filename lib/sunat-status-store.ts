import { create } from 'zustand';

export type SunatStatus = 'up' | 'down' | null;

interface SunatStatusStore {
  status: SunatStatus;
  setStatus: (status: SunatStatus) => void;
}

/**
 * Último estado conocido del servicio de SUNAT. Lo consulta el menú lateral (una sola
 * petición cada 30 s) y lo leen otras piezas, como el formulario de Nuevo comprobante.
 */
export const useSunatStatusStore = create<SunatStatusStore>((set) => ({
  status: null,
  setStatus: (status) => set({ status }),
}));
