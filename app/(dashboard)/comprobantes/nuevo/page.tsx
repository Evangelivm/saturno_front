'use client';

import { PageContainer, PageHeader } from '@/components/layout/page';
import { useState } from 'react';
import { ComprobanteForm } from '@/components/forms/comprobante-form';
import { UploadSection } from '@/components/upload/upload-section';
import { ComprobanteChecklist, type ArchivosProgreso } from '@/components/forms/comprobante-checklist';
import { type ComprobanteFormData } from '@/shared/schemas/comprobante.schema';
import { useNuevoComprobanteTour } from '@/hooks/use-nuevo-comprobante-tour';
import { useRegisterTour } from '@/hooks/use-register-tour';

export default function NuevoComprobantePage() {
  const [showUploadSection, setShowUploadSection] = useState(false);
  const [formDataSaved, setFormDataSaved] = useState<ComprobanteFormData | null>(null);
  const [datosFaltan, setDatosFaltan] = useState<string[]>([]);
  const [archivos, setArchivos] = useState<ArchivosProgreso | null>(null);

  const { startTour } = useNuevoComprobanteTour(showUploadSection);
  useRegisterTour(startTour);

  const handleValidated = (formData: ComprobanteFormData) => {
    setFormDataSaved(formData);
    setShowUploadSection(true);
  };

  return (
    <div>
      <PageContainer size="xl" className="space-y-6 sm:space-y-8 pb-24 sm:pb-8">
        <PageHeader
          title="Nuevo Comprobante"
          description="Valida tu comprobante con SUNAT y sube los archivos correspondientes"
        />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          <div className="space-y-6 sm:space-y-8">
            <ComprobanteForm onValidated={handleValidated} onMissingChange={setDatosFaltan} />

            {showUploadSection && formDataSaved && (
              <UploadSection formData={formDataSaved} onProgress={setArchivos} />
            )}
          </div>

          <div className="lg:sticky lg:top-6">
            <ComprobanteChecklist datosFaltan={datosFaltan} validado={showUploadSection} archivos={showUploadSection ? archivos : null} />
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
