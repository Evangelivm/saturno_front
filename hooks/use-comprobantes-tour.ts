'use client';

import { useEffect, useCallback } from 'react';

// v2: el recorrido se reescribió (menú lateral, "Reportes y descargas", sin emojis).
// Cambiar la clave hace que quien ya vio la versión anterior lo vea de nuevo.
const TOUR_KEY = 'comprobantes_tour_done_v2';

export function useComprobantesTour() {
  const startTour = useCallback(async () => {
    const { driver } = await import('driver.js');
    type DriveStep = NonNullable<Parameters<typeof driver>[0]>['steps'] extends (infer S)[] | undefined ? S : never;

    // El menú lateral solo existe como barra fija en pantallas medianas y grandes.
    const hasSidebar = window.matchMedia('(min-width: 768px)').matches && !!document.querySelector('#tour-sidebar');

    const steps: DriveStep[] = [
      {
        element: '#tour-header',
        popover: {
          title: 'Bienvenido a Comprobantes',
          description: 'Desde aquí gestionas todos tus comprobantes electrónicos validados con SUNAT. Te mostramos cómo funciona cada sección.',
          side: 'bottom',
          align: 'start',
        },
      },
      ...(hasSidebar
        ? [
            {
              element: '#tour-sidebar',
              popover: {
                title: 'Menú lateral',
                description: 'Desde aquí vas a Comprobantes, Nuevo comprobante, Reportes y descargas y Configuración. Puedes plegarlo con «Plegar menú» para tener más espacio.',
                side: 'right' as const,
                align: 'start' as const,
              },
            },
            {
              element: '#tour-sunat',
              popover: {
                title: 'Estado de SUNAT',
                description: 'Verde significa que SUNAT responde y puedes validar comprobantes. Si aparece en rojo, espera unos minutos y vuelve a intentarlo: no pierdes lo que hayas escrito.',
                side: 'right' as const,
                align: 'end' as const,
              },
            },
          ]
        : []),
      {
        element: '#tour-stats',
        popover: {
          title: 'Resumen general',
          description: 'Aquí ves de un vistazo cuántos comprobantes tienes, cuántos validó SUNAT con éxito y cuántos rechazó.',
          side: 'bottom',
          align: 'start',
        },
      },
      {
        element: '#tour-search',
        popover: {
          title: 'Buscar comprobantes',
          description: 'Filtra la lista escribiendo el número de serie, el RUC del cliente, el código alfanumérico o el estado (ACEPTADO, RECHAZADO, etc.).',
          side: 'bottom',
          align: 'start',
        },
      },
      {
        element: '#tour-table',
        popover: {
          title: 'Lista de comprobantes',
          description: 'Cada fila es un comprobante. Haz clic en una fila para ver sus detalles, los archivos adjuntos (factura, XML, guía) y las opciones de descarga.',
          side: 'top',
          align: 'start',
        },
      },
      {
        element: '#tour-btn-nuevo',
        popover: {
          title: 'Crear comprobante',
          description: 'Registra un comprobante nuevo. Podrás subir la factura, el XML, la guía de remisión y la orden de compra.',
          side: 'bottom',
          align: 'end',
        },
      },
      {
        element: '#tour-btn-lote',
        popover: {
          title: 'Reportes y descargas',
          description: 'Aquí bajas varios comprobantes en un solo archivo .zip, eligiendo el rango de fechas y los tipos de archivo. Si eres administrador, también encuentras el reporte en Excel.',
          side: 'bottom',
          align: 'end',
        },
      },
      {
        element: '#tour-help-btn',
        popover: {
          title: 'Ver esta guía de nuevo',
          description: 'Puedes volver a ver esta guía en cualquier momento con este botón. En cada pantalla te explica lo que hay en ella.',
          side: 'top',
          align: 'end',
        },
      },
    ];

    const driverObj = driver({
      showProgress: true,
      animate: true,
      overlayOpacity: 0.6,
      smoothScroll: true,
      allowClose: true,
      progressText: '{{current}} de {{total}}',
      nextBtnText: 'Siguiente →',
      prevBtnText: '← Anterior',
      doneBtnText: 'Entendido',
      onDestroyed: () => {
        localStorage.setItem(TOUR_KEY, 'true');
      },
      steps,
    });

    driverObj.drive();
  }, []);

  // Se lanza sola solo la primera vez.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(TOUR_KEY)) return;

    const timer = setTimeout(() => {
      startTour();
    }, 800);

    return () => clearTimeout(timer);
  }, [startTour]);

  return { startTour };
}
