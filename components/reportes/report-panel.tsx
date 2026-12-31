'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/lib/api-client';
import { fileDateInLima } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmpresaCombobox, type Empresa } from '@/components/ui/empresa-combobox';

interface Props {
  usuarios: { ruc: string; nombreEmpresa?: string | null }[];
}

/** Reporte Excel por empresa y rango de fechas (historial del sistema anterior). Solo administradores. */
export function ReportPanel({ usuarios }: Props) {
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [generating, setGenerating] = useState(false);

  const rangoInvalido = !!desde && !!hasta && desde > hasta;

  const handleGenerate = async () => {
    if (!empresa) return;
    setGenerating(true);
    try {
      const params = new URLSearchParams({ ruc: empresa.ruc });
      if (desde) params.set('desde', desde);
      if (hasta) params.set('hasta', hasta);

      const res = await apiClient.get(`/api/reportes/legacy?${params}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      const nombreSafe = (empresa.nombre || empresa.ruc)
        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s]/g, '')
        .trim()
        .replace(/\s+/g, '_');
      a.download = `reporte_${nombreSafe}_${fileDateInLima()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Reporte generado correctamente');
    } catch {
      toast.error('Error al generar el reporte');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="reporte-empresa">Empresa</Label>
        <EmpresaCombobox
          id="reporte-empresa"
          usuarios={usuarios}
          value={empresa}
          onChange={setEmpresa}
          placeholder="Buscar por nombre o RUC..."
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="reporte-desde">Fecha desde</Label>
          <Input id="reporte-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reporte-hasta">Fecha hasta</Label>
          <Input id="reporte-hasta" type="date" value={hasta} error={rangoInvalido} onChange={(e) => setHasta(e.target.value)} />
        </div>
      </div>
      {rangoInvalido && (
        <p role="alert" className="text-sm text-destructive">
          La fecha «desde» no puede ser posterior a «hasta».
        </p>
      )}

      <p className="text-sm text-muted-foreground" role="status">
        {empresa ? 'Las fechas son opcionales: sin ellas se incluye todo el historial de la empresa.' : 'Elige una empresa: el reporte se genera por empresa.'}
      </p>

      <Button variant="success" disabled={!empresa || generating || rangoInvalido} onClick={handleGenerate}>
        <FileSpreadsheet className="h-4 w-4" />
        {generating ? 'Generando...' : 'Generar reporte (.xlsx)'}
      </Button>
    </div>
  );
}
