'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/lib/api-client';
import { fileDateInLima } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmpresaCombobox, type Empresa } from '@/components/ui/empresa-combobox';

interface ReportDialogProps {
  open: boolean;
  onClose: () => void;
  usuarios: { ruc: string; nombreEmpresa?: string | null }[];
}

/** Reporte Excel del historial del sistema anterior, por empresa y rango de fechas. */
export function ReportDialog({ open, onClose, usuarios }: ReportDialogProps) {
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
      onClose();
      toast.success('Reporte generado correctamente');
    } catch {
      toast.error('Error al generar el reporte');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!generating}
      title="Generar reporte"
      description="Historial sistema anterior"
      icon={<FileSpreadsheet className="h-5 w-5" />}
      accent="success"
    >
      <div className="mt-5 space-y-4">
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

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="reporte-desde">Fecha desde</Label>
            <Input id="reporte-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reporte-hasta">Fecha hasta</Label>
            <Input
              id="reporte-hasta"
              type="date"
              value={hasta}
              error={rangoInvalido}
              onChange={(e) => setHasta(e.target.value)}
            />
          </div>
        </div>
        {rangoInvalido && (
          <p role="alert" className="text-sm text-destructive">
            La fecha &quot;desde&quot; no puede ser posterior a &quot;hasta&quot;.
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
        <Button variant="outline" onClick={onClose} disabled={generating} className="w-full sm:w-auto">
          Cancelar
        </Button>
        <Button
          variant="success"
          disabled={!empresa || generating || rangoInvalido}
          onClick={handleGenerate}
          className="w-full sm:w-auto"
        >
          <FileSpreadsheet className="h-4 w-4" />
          {generating ? 'Generando...' : 'Descargar Excel'}
        </Button>
      </div>
    </Dialog>
  );
}
