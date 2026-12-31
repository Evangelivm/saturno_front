'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { FileDropzone } from '@/components/upload/file-dropzone';
import { ComprobanteFormSchema, type ComprobanteFormData } from '@/shared/schemas/comprobante.schema';
import apiClient from '@/lib/api-client';
import { useSunatStatusStore } from '@/lib/sunat-status-store';
import { dmyToDateOnly, formatDateOnly } from '@/lib/dates';
import { toast } from 'sonner';

interface ComprobanteFormProps {
  onValidated: (formData: ComprobanteFormData) => void;
  /** Avisa qué datos faltan o no son válidos (para la lista «Qué falta para enviar»). */
  onMissingChange?: (missing: string[]) => void;
}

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

export function ComprobanteForm({ onValidated, onMissingChange }: ComprobanteFormProps) {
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

      if (response.data.success === true) {
        toast.success('Comprobante validado con SUNAT. Ahora adjunta los archivos.');
      } else if (response.data.success === false) {
        toast.warning(response.data.message || 'No se pudo validar con SUNAT. Puedes continuar y adjuntar los archivos igual.');
      } else {
        toast.info(response.data.message || 'SUNAT no está disponible. Puedes continuar y adjuntar los archivos igual.');
      }
      onValidated(validatedData);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al procesar la solicitud');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card id="tour-form">
      <CardHeader>
        <CardTitle>Validar Comprobante</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div id="tour-ocr" className="space-y-2">
            <Label>Autocompletar desde PDF (opcional)</Label>
            <FileDropzone
              label={extracting ? 'Extrayendo datos...' : 'Autocompletar con OCR'}
              accept={{ 'application/pdf': ['.pdf'] }}
              onDrop={handleExtract}
              uploaded={extracted}
              loading={extracting}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="numRuc">RUC</Label>
              <Input
                id="numRuc"
                name="numRuc"
                value={formData.numRuc}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.numRuc}
                aria-describedby={errors.numRuc ? "numRuc-error" : undefined}
                maxLength={11}
                inputMode="numeric"
                autoComplete="off"
                placeholder="20123456789"
              />
              <FieldError id="numRuc-error" message={errors.numRuc} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="codComp">Tipo de Comprobante</Label>
              <Select
                id="codComp"
                name="codComp"
                value={formData.codComp}
                onChange={handleChange}
              >
                <option value="01">Factura (01)</option>
                <option value="03">Boleta (03)</option>
                <option value="04">Liquidación (04)</option>
                <option value="07">Nota de Crédito (07)</option>
                <option value="08">Nota de Débito (08)</option>
                <option value="R1">Recibo por Honorarios (R1)</option>
                <option value="R7">Nota de Crédito RHE (R7)</option>
              </Select>
              <FieldError id="codComp-error" message={errors.codComp} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tipoFactura">Tipo de Factura</Label>
              <Select
                id="tipoFactura"
                name="tipoFactura"
                value={formData.tipoFactura}
                onChange={handleChange}
              >
                <option value="VENTA">Venta</option>
                <option value="REPARACION_RECONSTRUCCION">Reparación / Reconstrucción</option>
                <option value="TRANSPORTE">Transporte</option>
                <option value="ALQUILER">Alquiler</option>
                <option value="SERVICIO_SIN_GUIA">Servicio (sin guía)</option>
              </Select>
              <FieldError id="tipoFactura-error" message={errors.tipoFactura} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="numeroSerie">Serie</Label>
              <Input
                id="numeroSerie"
                name="numeroSerie"
                value={formData.numeroSerie}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.numeroSerie}
                aria-describedby={errors.numeroSerie ? "numeroSerie-error" : undefined}
                maxLength={4}
                placeholder="F001"
              />
              <FieldError id="numeroSerie-error" message={errors.numeroSerie} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="numero">Número</Label>
              <Input
                id="numero"
                name="numero"
                type="number"
                value={formData.numero || ''}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.numero}
                aria-describedby={errors.numero ? "numero-error" : undefined}
                placeholder="1234"
              />
              <FieldError id="numero-error" message={errors.numero} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fechaEmision">Fecha de Emisión</Label>
              <Input
                id="fechaEmision"
                name="fechaEmision"
                type="date"
                value={toIsoDate(formData.fechaEmision)}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.fechaEmision}
                aria-describedby={errors.fechaEmision ? "fechaEmision-error" : undefined}
              />
              <FieldError id="fechaEmision-error" message={errors.fechaEmision} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="condicionPago">Condición de Pago</Label>
              <Select
                id="condicionPago"
                name="condicionPago"
                value={formData.condicionPago}
                onChange={handleChange}
              >
                <option value="CONTADO">Contado</option>
                <option value="CREDITO">Crédito</option>
              </Select>
              <FieldError id="condicionPago-error" message={errors.condicionPago} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="credito">Crédito</Label>
              <Select
                id="credito"
                name="credito"
                disabled={formData.condicionPago !== 'CREDITO'}
                value={formData.credito ?? ''}
                onChange={handleChange}
              >
                <option value="">Seleccione</option>
                <option value="7">7 días</option>
                <option value="15">15 días</option>
                <option value="30">30 días</option>
                <option value="45">45 días</option>
                <option value="90">90 días</option>
              </Select>
              <FieldError id="credito-error" message={errors.credito} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="numeroOrden">N° Orden de Compra/Servicio</Label>
              <Input
                id="numeroOrden"
                name="numeroOrden"
                value={formData.numeroOrden}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.numeroOrden}
                aria-describedby={errors.numeroOrden ? "numeroOrden-error" : undefined}
                placeholder="OC-2025-001"
                maxLength={50}
              />
              <FieldError id="numeroOrden-error" message={errors.numeroOrden} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="monto">Monto (opcional)</Label>
              <Input
                id="monto"
                name="monto"
                type="number"
                step="0.01"
                value={formData.monto || ''}
                onChange={handleChange}
                onBlur={handleBlur}
                error={!!errors.monto}
                aria-describedby={errors.monto ? "monto-error" : undefined}
                placeholder="150.00"
              />
              <FieldError id="monto-error" message={errors.monto} />
            </div>
          </div>

          <Button
            id="tour-btn-validar"
            type="submit"
            size="lg"
            className="w-full"
            disabled={loading || missing.length > 0 || sunatCaido}
            aria-describedby="validar-ayuda"
          >
            {loading ? 'Validando...' : 'Validar con SUNAT'}
          </Button>
          <p id="validar-ayuda" role="status" className="text-center text-sm text-muted-foreground">
            {sunatCaido
              ? 'SUNAT no responde en este momento. No pierdes lo que escribiste: vuelve a intentarlo en unos minutos.'
              : missing.length > 0
                ? `Completa los datos para poder validar. Falta: ${missing.join(', ')}.`
                : 'Todo listo para validar con SUNAT.'}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
