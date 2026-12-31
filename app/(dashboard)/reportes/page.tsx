'use client';

import { useEffect, useState } from 'react';
import apiClient from '@/lib/api-client';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { ReportPanel } from '@/components/reportes/report-panel';
import { BatchDownloadPanel } from '@/components/reportes/batch-download-panel';

interface UsuarioLite {
  ruc: string;
  nombreEmpresa?: string | null;
}

export default function ReportesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [usuarios, setUsuarios] = useState<UsuarioLite[]>([]);

  useEffect(() => {
    if (!isAdmin) return;
    apiClient.get('/api/auth/users').then((res) => setUsuarios(res.data)).catch(() => {});
  }, [isAdmin]);

  return (
    <PageContainer size="lg" className="space-y-6">
      <PageHeader
        title="Reportes y descargas"
        description={isAdmin ? 'Un Excel con el resumen, o todos los archivos de los comprobantes en un solo .zip.' : 'Todos los archivos de tus comprobantes de un rango de fechas, en un solo .zip.'}
      />

      <div className={isAdmin ? 'grid items-start gap-6 lg:grid-cols-2' : 'max-w-2xl'}>
        {isAdmin && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Reporte en Excel</CardTitle>
              <CardDescription>Historial del sistema anterior, por empresa y rango de fechas.</CardDescription>
            </CardHeader>
            <CardContent>
              <ReportPanel usuarios={usuarios} />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Archivos en un .zip</CardTitle>
            <CardDescription>Descarga los documentos de los comprobantes de un rango de fechas.</CardDescription>
          </CardHeader>
          <CardContent>
            <BatchDownloadPanel />
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
