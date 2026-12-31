# Plan de mejoras UX/UI — saturno_front

Revisión estática del código (no se ejecutó la app). Los puntos marcados con **[verificar]** hay que confirmarlos en el navegador antes de tocar código.

Referencias de línea tomadas del código al momento de la revisión; pueden haberse movido.

---

## Fase 1 — Arreglos rápidos (alto impacto, poco esfuerzo)

- [x] **1.1 Estado de error en la lista de comprobantes**
  - Archivo: `app/(dashboard)/comprobantes/page.tsx` (fetch en ~L259-262, estado vacío en ~L853)
  - Problema: si el fetch falla, `comprobantes` queda `[]` y se muestra "No hay comprobantes registrados / Crear Comprobante".
  - Cambio: guardar un `loadError` en el estado; si existe, mostrar un bloque de error con botón **Reintentar** en lugar del estado vacío.
  - Listo cuando: con el backend apagado se ve el error y no el estado vacío.

- [x] **1.2 Feedback al resetear contraseña**
  - Archivo: `app/(dashboard)/usuarios/page.tsx` (`handleResetPassword`, ~L144-154)
  - Problema: éxito sin ningún aviso; sin confirmación previa.
  - Cambio: confirmar antes de ejecutar, `toast.success` al terminar, y mostrar/entregar la contraseña nueva según lo que devuelva el backend. Usar toasts también para errores (hoy usa un banner distinto al resto de la app).

- [x] **1.3 Rechazo de archivos en el dropzone**
  - Archivo: `components/upload/file-dropzone.tsx` (`useDropzone`, ~L16)
  - Problema: sin `onDropRejected`; un archivo del tipo equivocado se ignora en silencio.
  - Cambio: agregar `onDropRejected` que muestre `toast.error` con el motivo ("Solo se admite PDF", "Máximo N archivos"). Mostrar también el **nombre del archivo** cargado en el estado "Subido correctamente".

- [x] **1.4 Distinguir los dos "Pendiente"**
  - Archivo: `comprobantes/page.tsx` (`getEstadoLabel` ~L339 y badge de pago ~L915, ~L937, ~L1089)
  - Problema: el estado SUNAT y el estado de pago son ambos "Pendiente" en ámbar.
  - Cambio: renombrar el de SUNAT (ej. "En espera de SUNAT") o prefijar los badges ("SUNAT: …", "Pago: …"). Ajustar también la tarjeta de stats "Pendientes".

- [x] **1.5 Doble enlace activo en el navbar**
  - Archivo: `components/layout/navbar.tsx` (~L79, L104, L172, L198)
  - Problema: `pathname.startsWith(href + '/')` marca "Comprobantes" y "Nuevo Comprobante" a la vez (igual con usuarios).
  - Cambio: elegir el enlace activo con el match más largo, o usar match exacto para los enlaces "nuevo". Aprovechar para extraer un componente `NavLink` (hoy el bloque está copiado 4 veces).

- [x] **1.6 `aria-label` en botones de solo icono**
  - Archivos: `usuarios/page.tsx` (Actions ~L53-67), `comprobantes/page.tsx` (ver/descargar/reemplazar ~L1038-1064, cerrar diálogos ~L1400, L1679), `upload-section.tsx` (quitar guía ~L127), `navbar.tsx` (hamburguesa ~L151).
  - Cambio: añadir `aria-label` (no basta con `title`). En la hamburguesa, `aria-expanded` y etiqueta "Cerrar menú" cuando está abierto.

- [x] **1.7 Logout con feedback de error**
  - Archivo: `navbar.tsx` (~L17-24): reemplazar `console.error` por `toast.error`.

---

## Fase 2 — Componente `Dialog` compartido

Hoy hay dos diálogos hechos a mano dentro de `comprobantes/page.tsx` (lote ~L1384, reporte ~L1663) y un `window.confirm` (~L455).

- [x] **2.1 Crear `components/ui/dialog.tsx`**
  - `role="dialog"`, `aria-modal`, `aria-labelledby`.
  - Foco atrapado, foco inicial, devolver foco al cerrar.
  - Cierre con **Escape**; bloqueo de scroll del body.
  - Entrada/salida animada (fade + escala/slide, curva `--ease-smooth`); en móvil, bottom sheet que sube desde abajo. Respetar `prefers-reduced-motion` (solo fade).
  - Opcional (pendiente): arrastrar hacia abajo para cerrar en móvil.

- [x] **2.2 Crear `ConfirmDialog`** para acciones destructivas.
  - Reemplaza `window.confirm` (comprobantes) y el "¿Seguro?" en línea (usuarios) → un solo patrón.
  - Texto debe nombrar lo que se borra ("¿Eliminar el comprobante F001-123?").

- [x] **2.3 Migrar los diálogos de lote y reporte** al nuevo `Dialog`.
  - Quitar colores `gray-*` y `dark:*` fijos; usar tokens (`bg-card`, `text-foreground`, `border-border`).
  - Extraer el autocompletado de empresa (duplicado en ambos diálogos) a `EmpresaCombobox`.

---

## Fase 3 — Tokens y colores

- [x] **3.1 Decidir el modo oscuro** **[verificar]**
  - Archivo: `app/globals.css`.
  - Hoy `@theme` (L4-31) usa valores fijos y `.dark` (L79-110) cambia variables que casi nada lee → modo oscuro inerte. Además `dark:*` en los diálogos reacciona al SO (Tailwind v4 sin `@custom-variant dark`), pudiendo mostrar diálogos oscuros en una página clara.
  - Opciones: (a) **quitar** `.dark` y los `dark:*` si no se soportará; (b) **implementarlo** bien: `@custom-variant dark (&:where(.dark, .dark *))`, tokens únicos y revisar `--primary` oscuro (hoy es el gris de shadcn, no la marca).
  - Eliminar la duplicación de tokens (`@theme` + `:root` raw channels): una sola fuente de verdad.

- [x] **3.2 Reemplazar colores fijos de Tailwind por tokens**
  - `green-/red-/amber-/orange-/blue-/purple-/gray-` en `comprobantes/page.tsx`, `usuarios/page.tsx`, `configuracion/page.tsx`, `login`, `register`, `comprobante-form.tsx` → `success`, `destructive`, `warning`, `brand`, `muted`.
  - Crear `components/ui/badge.tsx` / `StatusBadge` con variantes y úsalo en todos lados (SUNAT, pago, rol, activo/inactivo, tipo de archivo).

- [x] **3.3 Contraste de badges**
  - `text-green-600/bg-green-50`, `text-amber-600/bg-amber-50`, `text-orange-600/bg-orange-50` ≈ 3:1. Objetivo AA 4.5:1 (usar tonos 700/800 o tokens oscurecidos).
  - Evitar `text-[10px]` y `text-[11px]`; mínimo 12px.

---

## Fase 4 — Formularios y accesibilidad

- [x] **4.1 Usar siempre `Input` / `Label` / `Select` del sistema**
  - `<input>` sueltos con foco débil (`ring-brand/20`): `configuracion/page.tsx` (~L119-147), formulario de pago (`comprobantes/page.tsx` ~L1108-1146), buscador (~L824), inputs de fecha/empresa de los diálogos.
  - Asociar `<label htmlFor>`; el buscador necesita `aria-label`.

- [x] **4.2 Formulario de comprobante** (`components/forms/comprobante-form.tsx`)
  - Fecha de emisión (~L254): `type="date"` o máscara `DD/MM/YYYY`, en vez de texto libre.
  - "Crédito" (~L274): deshabilitar/ocultar cuando `condicionPago === 'CONTADO'`.
  - Errores: `aria-describedby` + `role="alert"` en el mensaje; al fallar el envío, enfocar el primer campo con error.
  - Usar color `text-destructive` en lugar de `text-red-600`.

- [x] **4.3 Subida de archivos** (`upload-section.tsx`, `file-dropzone.tsx`)
  - Contador de progreso "2 de 4 archivos" y lista de lo que falta junto al botón deshabilitado.
  - Estilo `focus-visible` en el dropzone.
  - Poder quitar/reemplazar un archivo ya cargado (no solo la guía).

- [x] **4.4 Login y registro**
  - `autoComplete="username"` / `"current-password"` / `"new-password"`; `inputMode="numeric"` y filtrar a dígitos en RUC.
  - Botón mostrar/ocultar contraseña.
  - Mostrar la regla de 8 caracteres desde el inicio, no solo tras enviar.
  - `role="alert"` en el mensaje de error; usar `Label` en lugar de `<label>` sueltos; `next/image` en lugar de `<img>`.

---

## Fase 5 — Layout y consistencia

- [x] **5.1 Unificar contenedor y título de página**
  - Hoy: comprobantes `max-w-7xl` / `p-3 sm:p-6` / título `text-2xl sm:text-3xl`; usuarios `max-w-5xl` / `px-3 sm:px-4 py-5 sm:py-8` / `text-xl sm:text-2xl`; configuración `max-w-3xl` / `px-4 py-8` / `text-2xl`.
  - Crear `PageHeader` y un contenedor común. Usuarios debería ser más ancho (tabla de 8 columnas en 5xl queda apretada).

- [x] **5.2 Áreas táctiles ≥ 44px en móvil**
  - Botones de icono de usuarios y de archivos (~26px hoy) y `Button size="sm"` (32px). Agregar variante `icon-sm` con área táctil ampliada en móvil.

- [x] **5.3 Ordenar en móvil**
  - `SortHeader` solo existe en `hidden md:grid`. Agregar un selector "Ordenar por" en móvil. Mostrar fecha (y archivos) en la fila móvil.

- [x] **5.4 Lista legacy**
  - Está al final de la tabla con paginación propia; hay que hacer scroll por 30 filas para verla. Evaluar pestañas "Sistema actual / Historial anterior" o un separador/ancla visible.

- [x] **5.5 Botón flotante "Tutorial"**
  - No debe tapar la paginación en móvil (subir/agrandar margen inferior o moverlo al header en pantallas pequeñas).

---

## Fase 6 — Motion y carga (pulido)

- [x] **6.1 Filas expandibles animadas**: expandir/colapsar con la técnica `grid-template-rows` (ya usada en el navbar) en lugar de montar/desmontar de golpe; añadir `aria-expanded` y `aria-controls` al botón de fila.
- [x] **6.2 Skeletons** en lugar de "Cargando..." a pantalla completa (comprobantes, usuarios, configuración). Ya existe el keyframe `shimmer`.
- [x] **6.3 Metadata por página**: `title` distinto por ruta (`generateMetadata` / `metadata` en cada layout/page).

---

## Verificaciones pendientes en navegador

- [ ] Con el SO en modo oscuro: ¿los diálogos salen oscuros sobre página clara? (3.1)
- [ ] ¿`fechaEmision` llega como `YYYY-MM-DD`? Si sí, `formatDate` (`comprobantes/page.tsx` ~L318, usa `new Date(...)`) muestra un día antes en Perú (UTC-5). La fecha de pago ya se trata bien (~L490); aplicar el mismo criterio.
- [ ] En `/comprobantes/nuevo` y `/usuarios/nuevo`, ¿se resaltan dos enlaces del navbar? (1.5)
- [ ] Pasar Lighthouse/axe en login, comprobantes y usuarios antes y después de los cambios.

---

## Refactor recomendado (habilita lo anterior)

`app/(dashboard)/comprobantes/page.tsx` tiene ~1800 líneas. Extraer, en este orden:
1. `StatusBadge` / `Badge`
2. `Dialog` + `ConfirmDialog`
3. `EmpresaCombobox`
4. `ComprobanteRow` (+ `ComprobanteDetail`, `PagoForm`)
5. `LegacyRow`
6. `BatchDownloadDialog` y `ReporteDialog`
7. Hook `useComprobantes` (fetch, paginación, orden, filtros)

## Orden sugerido de ejecución

1. Fase 1 completa (1-2 h).
2. Fase 2 (`Dialog`) + refactor 1-3.
3. Fase 3 (tokens/badges).
4. Fases 4 y 5.
5. Fase 6.

---

## Refactor y Lighthouse (hecho)

- [x] `components/comprobantes/types.ts` (tipos, constantes, helpers puros), `status-badges.tsx` (`EstadoBadge`, `PagoBadge`, `FileTypeBadge` sobre `Badge`), `legacy-row.tsx` y `hooks/use-comprobantes.ts` (datos, filtros, orden, paginación). `comprobantes/page.tsx`: 1689 → ~1300 líneas.
- [ ] Pendiente: extraer la fila del sistema actual (`ComprobanteRow`) y el diálogo de lote (`BatchDialog`).
- Lighthouse (build de producción, sin backend; solo `/login` y `/register`): Performance 100/92-93 (desktop/móvil), Accesibilidad 100, Buenas prácticas 96, SEO 100. LCP móvil ~3 s (el logo, con mucho retraso de render por la CPU simulada). El único error de consola es `ERR_CONNECTION_REFUSED` al consultar `/api/auth/me` sin backend.
- [ ] Sin medir: las páginas del dashboard (requieren sesión y backend).

### Lighthouse del dashboard (sesión admin, escritorio, servidor `next dev`)
- Antes de corregir: Accesibilidad 89–100. Hallazgos: badge "Solo lectura" con contraste 3.2:1, orden de encabezados (`CardTitle` era `h3` tras el `h1`), `input` del dropzone sin etiqueta, `select` de rol sin nombre.
- [x] Corregidos: `CardTitle` → `h2`, `aria-label` en el dropzone y en el filtro de rol, "Solo lectura" con `Badge`.
- Después: Accesibilidad 100 en `/configuracion` y `/usuarios`; 94–95 en `/comprobantes` y `/comprobantes/nuevo` por `aria-expanded` que driver.js pone en el elemento resaltado cuando el tutorial arranca solo (primera visita). No es del código propio.
- Performance **no concluyente**: se midió contra `next dev` (TBT de 1–9 s en móvil). Hay que repetirla con `next build && next start` en el puerto 3000 (el back solo permite CORS desde ahí).
