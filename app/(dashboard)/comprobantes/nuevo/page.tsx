'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { ComprobanteForm } from '@/components/forms/comprobante-form';
import { ComprobanteChecklist } from '@/components/forms/comprobante-checklist';
import { ARCHIVOS_VACIOS, DocumentosSection, type ArchivosElegidos } from '@/components/upload/upload-section';
import { type ComprobanteFormData } from '@/shared/schemas/comprobante.schema';
import apiClient from '@/lib/api-client';
import { useNuevoComprobanteTour } from '@/hooks/use-nuevo-comprobante-tour';
import { useRegisterTour } from '@/hooks/use-register-tour';

export default function NuevoComprobantePage() {
  const router = useRouter();
  const [validatedData, setValidatedData] = useState<ComprobanteFormData | null>(null);
  const [datosFaltan, setDatosFaltan] = useState<string[]>([]);
  const [tipoFactura, setTipoFactura] = useState<ComprobanteFormData['tipoFactura']>('VENTA');
  const [archivos, setArchivos] = useState<ArchivosElegidos>(ARCHIVOS_VACIOS);
  const [enviando, setEnviando] = useState(false);

  const validado = validatedData !== null;
  const requiereGuia = tipoFactura !== 'SERVICIO_SIN_GUIA';

  const { startTour } = useNuevoComprobanteTour(validado);
  useRegisterTour(startTour);

  const completo =
    validado && !!archivos.factura && !!archivos.xml && !!archivos.ordenCompra && (!requiereGuia || archivos.guia.length > 0);

  const enviar = async () => {
    if (!completo || enviando || !validatedData) return;
    setEnviando(true);
    try {
      const body = new FormData();
      body.append('data', JSON.stringify(validatedData));
      body.append('factura', archivos.factura!);
      body.append('xml', archivos.xml!);
      if (requiereGuia) archivos.guia.forEach((f) => body.append('guia', f));
      body.append('ordenCompra', archivos.ordenCompra!);

      // fetch() nativo, no axios: axios (empaquetado por Next.js/Webpack en este
      // proyecto) termina serializando el FormData como JSON en vez de mandarlo
      // como multipart — bug conocido de axios con ciertos bundlers.
      const res = await fetch(`${apiClient.defaults.baseURL}/api/comprobantes`, {
        method: 'POST',
        credentials: 'include',
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Error ${res.status}`);

      if (data.success === true) toast.success('Comprobante registrado y validado con SUNAT');
      else if (data.success === false) toast.warning(data.message || 'Comprobante registrado, pero no se pudo validar con SUNAT');
      else toast.info(data.message || 'Comprobante registrado. Se validará cuando SUNAT esté disponible.');
      router.push('/comprobantes');
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : 'Error al registrar el comprobante');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PageContainer size="xl" className="pb-24 sm:pb-8">
      <nav aria-label="Ruta" className="mb-2 text-sm text-muted-foreground">
        <Link href="/comprobantes" className="text-brand hover:underline">Comprobantes</Link> / Nuevo
      </nav>
      <PageHeader
        title="Nuevo comprobante"
        description="Primero validamos el comprobante con SUNAT; después subes los documentos. La lista de la derecha te dice qué falta."
      />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 rounded-xl border border-border bg-card">
          <ComprobanteForm
            validated={validado}
            onValidated={setValidatedData}
            onEdit={() => setValidatedData(null)}
            onMissingChange={setDatosFaltan}
            onTipoChange={setTipoFactura}
          />
          <DocumentosSection bloqueado={!validado} requiereGuia={requiereGuia} archivos={archivos} onChange={setArchivos} />
        </div>

        <div className="lg:sticky lg:top-6">
          <ComprobanteChecklist
            datosFaltan={datosFaltan}
            validado={validado}
            archivos={{
              factura: !!archivos.factura,
              xml: !!archivos.xml,
              guia: archivos.guia.length > 0,
              ordenCompra: !!archivos.ordenCompra,
              requiereGuia,
            }}
            enviando={enviando}
            onEnviar={enviar}
          />
        </div>
      </div>
    </PageContainer>
  );
}
