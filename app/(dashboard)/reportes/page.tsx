'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { ReportDialog } from '@/components/comprobantes/report-dialog';
import { BatchDownloadPanel } from '@/components/reportes/batch-download-panel';

interface UsuarioLite {
  ruc: string;
  nombreEmpresa?: string | null;
}

export default function ReportesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [showReporte, setShowReporte] = useState(false);
  const [usuarios, setUsuarios] = useState<UsuarioLite[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.get('/api/auth/users').then((res) => setUsuarios(res.data)).catch(() => {});
  }, [isAdmin]);

  return (
    <PageContainer size="md" className="space-y-6">
      <PageHeader
        title="Reportes y descargas"
        description="Baja tus archivos por rango de fechas y, si eres administrador, el reporte en Excel."
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Descargar archivos por fechas</CardTitle>
          <CardDescription>Elige el rango y los tipos de archivo que necesitas.</CardDescription>
        </CardHeader>
        <CardContent>
          <BatchDownloadPanel />
        </CardContent>
      </Card>

      {isAdmin && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Reporte en Excel</CardTitle>
            <CardDescription>
              Historial del sistema anterior, por empresa y rango de fechas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="success" onClick={() => setShowReporte(true)}>
              <FileSpreadsheet className="h-4 w-4" />
              Generar reporte Excel
            </Button>
          </CardContent>
        </Card>
      )}

      <ReportDialog open={showReporte} onClose={() => setShowReporte(false)} usuarios={usuarios} />
    </PageContainer>
  );
}
