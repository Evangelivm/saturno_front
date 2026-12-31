'use client';

import { useEffect } from 'react';
import { useHelpStore } from '@/lib/help-store';

/** Hace que el botón «Ver guía» del layout lance el recorrido de esta página. */
export function useRegisterTour(startTour: () => void) {
  const register = useHelpStore((s) => s.register);
  useEffect(() => {
    register(startTour);
    return () => register(null);
  }, [register, startTour]);
}
