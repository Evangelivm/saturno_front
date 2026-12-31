'use client';

import { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useDropzone } from 'react-dropzone';
import { Check, UploadCloud, Loader2, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ComprobanteFormSchema, type ComprobanteFormData } from '@/shared/schemas/comprobante.schema';
import apiClient from '@/lib/api-client';
import { useSunatStatusStore } from '@/lib/sunat-status-store';
import { dmyToDateOnly, formatDateOnly } from '@/lib/dates';
import { toast } from 'sonner';

interface ComprobanteFormProps {
  /** true cuando SUNAT ya respondió y se pueden subir los documentos. */
  validated: boolean;
  onValidated: (formData: ComprobanteFormData) => void;
  /** El usuario quiere cambiar los datos: se vuelve a pedir la validación. */
  onEdit: () => void;
  /** Avisa qué datos faltan o no son válidos (para la lista «Para enviar necesitas»). */
  onMissingChange?: (missing: string[]) => void;
  /** Avisa el tipo de operación elegido (decide si se pide guía). */
  onTipoChange?: (tipo: ComprobanteFormData['tipoFactura']) => void;
}

const TIPOS_OPERACION: [ComprobanteFormData['tipoFactura'], string][] = [
  ['REPARACION_RECONSTRUCCION', 'Reparación'],
  ['TRANSPORTE', 'Transporte'],
  ['VENTA', 'Venta'],
  ['ALQUILER', 'Alquiler'],
  ['SERVICIO_SIN_GUIA', 'Servicio sin guía'],
];

const FIELD_ORDER = ['numRuc', 'codComp', 'tipoFactura', 'numeroSerie', 'numero', 'fechaEmision', 'condicionPago', 'credito', 'numeroOrden', 'monto'];

const FIELD_LABEL: Record<string, string> = {
  numRuc: 'RUC (11 dígitos)',
  numeroSerie: 'serie',
  numero: 'número',
  fechaEmision: 'fecha de emisión',
  numeroOrden: 'orden de compra',
  monto: 'monto válido',
};

/** DD/MM/YYYY (formato del schema y del OCR) → YYYY-MM-DD (input type="date"). */
const toIsoDate = (v: string) => dmyToDateOnly(v) ?? '';
/** YYYY-MM-DD → DD/MM/YYYY. */
const fromIsoDate = (v: string) => formatDateOnly(v);

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function ComprobanteForm({ validated, onValidated, onEdit, onMissingChange, onTipoChange }: ComprobanteFormProps) {
  const [formData, setFormData] = useState<ComprobanteFormData>({
    numRuc: '',
    codComp: '01',
    numeroSerie: '',
    numero: 0,
    fechaEmision: '',
    condicionPago: 'CONTADO',
    credito: undefined,
    tipoFactura: 'VENTA',
    numeroOrden: '',
    monto: undefined,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState(false);
  const sunatCaido = useSunatStatusStore((s) => s.status === 'down');
  const [valResult, setValResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Datos que todavía faltan o no son válidos: con ellos se habilita (o no) «Validar con SUNAT».
  const missing = useMemo(() => {
    const result = ComprobanteFormSchema.safeParse(formData);
    if (result.success) return [] as string[];
    const keys = new Set(result.error.issues.map((i) => String(i.path[0])));
    return FIELD_ORDER.filter((k) => keys.has(k) && FIELD_LABEL[k]).map((k) => FIELD_LABEL[k]);
  }, [formData]);

  useEffect(() => {
    onMissingChange?.(missing);
  }, [missing, onMissingChange]);

  useEffect(() => {
    onTipoChange?.(formData.tipoFactura);
  }, [formData.tipoFactura, onTipoChange]);

  const handleExtract = async (files: File[]) => {
    if (extracting) return;
    const file = files[0];
    if (!file) return;

    setExtracting(true);
    try {
      const ocrFormData = new FormData();
      ocrFormData.append('file', file);

      // fetch() nativo, no axios: evita el bug de serialización de FormData con
      // el bundler de este proyecto (ver comentarios en upload-section.tsx).
      const res = await fetch(`${apiClient.defaults.baseURL}/api/ocr/extract`, {
        method: 'POST',
        credentials: 'include',
        body: ocrFormData,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || `Error ${res.status}`);

      const fields = body.data ?? {};
      setFormData(prev => ({
        ...prev,
        numRuc: fields.numRuc ?? prev.numRuc,
        codComp: fields.codComp ?? prev.codComp,
        numeroSerie: fields.numeroSerie ?? prev.numeroSerie,
        numero: fields.numero ?? prev.numero,
        fechaEmision: fields.fechaEmision ?? prev.fechaEmision,
        monto: fields.monto ?? prev.monto,
      }));
      setExtracted(true);
      toast.success('Datos extraídos del PDF — revísalos antes de validar');
    } catch (error: any) {
      toast.error(error.message || 'No se pudo extraer datos del archivo');
    } finally {
      setExtracting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name } = e.target;
    const value = name === 'fechaEmision' ? fromIsoDate(e.target.value) : e.target.value;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'numero' || name === 'monto' ? (value ? parseFloat(value) : undefined) : value,
      // Al pasar a CONTADO el plazo de crédito deja de aplicar.
      ...(name === 'condicionPago' && value === 'CONTADO' ? { credito: undefined } : {}),
    }));
    // Limpiar error del campo
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  // Feedback inline: valida un campo apenas el usuario sale de él, en vez de
  // esperar al submit. Reutiliza el schema completo (no hay reglas cruzadas
  // entre campos hoy, pero así queda correcto si en el futuro las hay).
  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name } = e.target;
    const result = ComprobanteFormSchema.safeParse(formData);
    if (result.success) {
      setErrors(prev => (prev[name] ? { ...prev, [name]: '' } : prev));
      return;
    }
    const issue = result.error.issues.find((i) => i.path[0] === name);
    setErrors(prev => ({ ...prev, [name]: issue?.message ?? '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    const parsed = ComprobanteFormSchema.safeParse(formData);
    if (!parsed.success) {
      const newErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if (key && !newErrors[key]) newErrors[key] = issue.message;
      }
      setErrors(newErrors);
      setLoading(false);
      // Lleva el foco al primer campo con error, en el orden visual del formulario.
      const first = FIELD_ORDER.find((k) => newErrors[k]);
      if (first) document.getElementById(first)?.focus();
      return;
    }
    const validatedData = parsed.data;

    try {
      // Solo verifica en SUNAT — todavía no se guarda nada. El registro recién
      // se crea cuando el usuario adjunta los 4 archivos (ver UploadSection).
      const response = await apiClient.post('/api/comprobantes/validar-sunat', validatedData);

      if (response.data.duplicate) {
        toast.error(response.data.message || 'Este comprobante ya fue registrado anteriormente');
        return;
      }

      const serieNumero = `${validatedData.numeroSerie.toUpperCase()}-${String(validatedData.numero).padStart(6, '0')}`;
      if (response.data.success === true) {
        setValResult({ ok: true, message: `El comprobante ${serieNumero} existe y está vigente${validatedData.monto ? ' y el monto coincide' : ''}. Ya puedes subir los documentos.` });
        toast.success('Comprobante validado con SUNAT');
      } else {
        const message = response.data.message || (response.data.success === false ? 'No se pudo validar con SUNAT.' : 'SUNAT no está disponible.');
        setValResult({ ok: false, message: `${message} Puedes continuar y adjuntar los archivos igual.` });
        toast.warning(message);
      }
      onValidated(validatedData);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al procesar la solicitud');
    } finally {
      setLoading(false);
    }
  };

  const locked = validated;
  const sunatStatus = useSunatStatusStore((s) => s.status);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    onDrop: handleExtract,
    onDropRejected: () => toast.error('Solo se aceptan archivos PDF'),
    disabled: extracting || locked,
  });

  const tipoSinGuia = formData.tipoFactura === 'SERVICIO_SIN_GUIA';
  const puedeValidar = !loading && missing.length === 0 && !sunatCaido;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <section id="tour-form" className="border-b border-border p-5 sm:p-6">
        <h2 className="text-base font-semibold">
          <span className="mr-2 font-mono text-brand">1</span>Datos del comprobante
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Los campos con <span className="text-destructive">*</span> son obligatorios. Hasta completarlos no se puede validar con SUNAT.
        </p>

        <div
          id="tour-ocr"
          {...getRootProps()}
          className={cn(
            'mb-5 flex flex-wrap items-center gap-3.5 rounded-xl border-[1.5px] border-dashed border-border bg-muted/40 p-4 transition-colors',
            isDragActive && 'border-brand bg-brand/5',
            locked && 'opacity-60',
          )}
        >
          <input {...getInputProps({ 'aria-label': 'Autocompletar con la factura (PDF)' })} />
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand" aria-hidden>
            {extracting ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : extracted ? <Check className="h-[18px] w-[18px]" /> : <UploadCloud className="h-[18px] w-[18px]" />}
          </span>
          <div className="min-w-[14rem] flex-1">
            <p className="font-semibold">Autocompletar con la factura</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {extracting
                ? 'Leyendo el PDF…'
                : 'Arrastra el PDF aquí y llenamos el formulario por ti. Revisa los datos antes de validar. Es opcional: también puedes escribirlos a mano.'}
            </p>
          </div>
          <button
            type="button"
            onClick={open}
            disabled={extracting || locked}
            className="h-9 cursor-pointer rounded-lg border border-input bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Elegir PDF
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Field id="numRuc" label="RUC" required error={errors.numRuc}>
            <Input id="numRuc" name="numRuc" value={formData.numRuc} onChange={handleChange} onBlur={handleBlur} error={!!errors.numRuc}
              aria-describedby={errors.numRuc ? 'numRuc-error' : undefined} maxLength={11} inputMode="numeric" autoComplete="off"
              placeholder="20123456789" disabled={locked} className="font-mono" />
          </Field>

          <Field id="codComp" label="Tipo de comprobante" required error={errors.codComp}>
            <Select id="codComp" name="codComp" value={formData.codComp} onChange={handleChange} disabled={locked}>
              <option value="01">Factura (01)</option>
              <option value="03">Boleta (03)</option>
              <option value="04">Liquidación (04)</option>
              <option value="07">Nota de Crédito (07)</option>
              <option value="08">Nota de Débito (08)</option>
              <option value="R1">Recibo por Honorarios (R1)</option>
              <option value="R7">Nota de Crédito RHE (R7)</option>
            </Select>
          </Field>

          <Field id="fechaEmision" label="Fecha de emisión" required error={errors.fechaEmision}>
            <Input id="fechaEmision" name="fechaEmision" type="date" value={toIsoDate(formData.fechaEmision)} onChange={handleChange}
              onBlur={handleBlur} error={!!errors.fechaEmision} aria-describedby={errors.fechaEmision ? 'fechaEmision-error' : undefined}
              disabled={locked} className="font-mono" />
          </Field>

          <Field id="numeroSerie" label="Serie" required error={errors.numeroSerie}>
            <Input id="numeroSerie" name="numeroSerie" value={formData.numeroSerie} onChange={handleChange} onBlur={handleBlur}
              error={!!errors.numeroSerie} aria-describedby={errors.numeroSerie ? 'numeroSerie-error' : undefined} maxLength={4}
              placeholder="F001" disabled={locked} className="font-mono uppercase" />
          </Field>

          <Field id="numero" label="Número" required error={errors.numero}>
            <Input id="numero" name="numero" type="number" inputMode="numeric" value={formData.numero || ''} onChange={handleChange}
              onBlur={handleBlur} error={!!errors.numero} aria-describedby={errors.numero ? 'numero-error' : undefined}
              placeholder="413" disabled={locked} className="font-mono" />
          </Field>

          <Field id="monto" label="Monto total (S/)" optional error={errors.monto}>
            <Input id="monto" name="monto" type="number" inputMode="decimal" step="0.01" value={formData.monto || ''} onChange={handleChange}
              onBlur={handleBlur} error={!!errors.monto} aria-describedby={errors.monto ? 'monto-error' : undefined}
              placeholder="0.00" disabled={locked} className="text-right font-mono" />
          </Field>

          <Field id="condicionPago" label="Condición de pago" required error={errors.condicionPago}>
            <Select id="condicionPago" name="condicionPago" value={formData.condicionPago} onChange={handleChange} disabled={locked}>
              <option value="CONTADO">Contado</option>
              <option value="CREDITO">Crédito</option>
            </Select>
          </Field>

          {formData.condicionPago === 'CREDITO' && (
            <Field id="credito" label="Días de crédito" required error={errors.credito}>
              <Select id="credito" name="credito" value={formData.credito ?? ''} onChange={handleChange} disabled={locked}>
                <option value="">Seleccione</option>
                <option value="7">7 días</option>
                <option value="15">15 días</option>
                <option value="30">30 días</option>
                <option value="45">45 días</option>
                <option value="90">90 días</option>
              </Select>
            </Field>
          )}

          <Field id="numeroOrden" label="Orden de compra" required error={errors.numeroOrden}>
            <Input id="numeroOrden" name="numeroOrden" value={formData.numeroOrden} onChange={handleChange} onBlur={handleBlur}
              error={!!errors.numeroOrden} aria-describedby={errors.numeroOrden ? 'numeroOrden-error' : undefined}
              placeholder="4500131" maxLength={50} disabled={locked} className="font-mono" />
          </Field>
        </div>

        <p className="mt-5 text-sm font-medium" id="tipo-operacion-label">
          Tipo de operación<span aria-hidden className="text-destructive"> *</span>
        </p>
        <div id="tipoFactura" role="radiogroup" aria-labelledby="tipo-operacion-label" className="mt-2 flex flex-wrap gap-2">
          {TIPOS_OPERACION.map(([value, label]) => {
            const on = formData.tipoFactura === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={locked}
                onClick={() => setFormData((prev) => ({ ...prev, tipoFactura: value }))}
                className={cn(
                  'h-9 cursor-pointer rounded-full border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                  on ? 'border-brand bg-secondary text-secondary-foreground' : 'border-input bg-card hover:bg-muted',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {tipoSinGuia
            ? 'Este tipo de servicio no lleva guía de remisión: no se pide.'
            : 'Para este tipo de operación se piden factura, XML, guía y orden de compra.'}
        </p>
      </section>

      <section className="border-b border-border p-5 sm:p-6">
        <h2 className="mb-3 text-base font-semibold">
          <span className="mr-2 font-mono text-brand">2</span>Validación con SUNAT
        </h2>

        {validated ? (
          <div
            role="status"
            className={cn(
              'flex items-start gap-3 rounded-xl px-4 py-3.5',
              valResult?.ok === false ? 'bg-warning/10 text-warning-strong' : 'bg-success/10 text-success',
            )}
          >
            {valResult?.ok === false ? <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <Check className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
            <div className="min-w-0">
              <p className="font-semibold">{valResult?.ok === false ? 'Falta confirmar con SUNAT' : 'SUNAT aceptó el comprobante'}</p>
              <p className="mt-0.5 text-sm">{valResult?.message ?? 'Ya puedes subir los documentos.'}</p>
              <button
                type="button"
                onClick={() => { setValResult(null); onEdit(); }}
                className="mt-2 cursor-pointer text-xs underline underline-offset-2 hover:no-underline"
              >
                Cambiar los datos del comprobante
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                id="tour-btn-validar"
                type="submit"
                disabled={!puedeValidar}
                aria-describedby="validar-ayuda"
                className={cn(
                  'h-10 cursor-pointer rounded-lg px-[18px] text-sm font-semibold transition-colors disabled:cursor-not-allowed',
                  puedeValidar ? 'bg-brand text-brand-foreground hover:bg-brand/90' : 'bg-muted text-muted-foreground',
                )}
              >
                {loading ? 'Validando…' : 'Validar con SUNAT'}
              </button>
              <span
                role="status"
                className={cn(
                  'inline-flex items-center gap-2 text-sm font-medium',
                  sunatStatus === 'down' ? 'text-destructive' : sunatStatus === 'up' ? 'text-success' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn('h-2 w-2 rounded-full', sunatStatus === 'down' ? 'bg-destructive' : sunatStatus === 'up' ? 'bg-success' : 'bg-muted-foreground/50')}
                  aria-hidden
                />
                {sunatStatus === 'down' ? 'SUNAT no disponible' : sunatStatus === 'up' ? 'SUNAT disponible' : 'Comprobando SUNAT…'}
              </span>
            </div>
            <p id="validar-ayuda" className="mt-2.5 text-sm text-muted-foreground">
              {sunatCaido
                ? 'SUNAT no está respondiendo. No pierdes nada: vuelve a intentarlo en unos minutos.'
                : missing.length > 0
                  ? `Completa la parte 1 para poder validar. Falta: ${missing.join(', ')}.`
                  : 'Tarda unos segundos. Revisa que serie, número, fecha y monto sean los de la factura.'}
            </p>
          </>
        )}
      </section>
    </form>
  );
}

function Field({
  id, label, required, optional, error, children,
}: { id: string; label: string; required?: boolean; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm">
        {label}
        {required && <span aria-hidden className="text-destructive"> *</span>}
        {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </Label>
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
