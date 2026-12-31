'use client';

import { useDropzone, type FileRejection } from 'react-dropzone';
import { Upload, CheckCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface FileDropzoneProps {
  label: string;
  accept: Record<string, string[]>;
  onDrop: (files: File[]) => void;
  uploaded: boolean;
  loading?: boolean;
  maxFiles?: number;
  /** Nombre del archivo ya cargado, para confirmar cuál se subió. */
  fileName?: string;
}

function describeRejection(rejections: FileRejection[], accept: Record<string, string[]>, maxFiles: number) {
  const codes = new Set(rejections.flatMap((r) => r.errors.map((e) => e.code)));
  if (codes.has('too-many-files')) {
    return `Máximo ${maxFiles} archivo${maxFiles > 1 ? 's' : ''} a la vez`;
  }
  if (codes.has('file-invalid-type')) {
    const exts = Array.from(new Set(Object.values(accept).flat())).join(', ');
    return `Tipo de archivo no permitido. Formatos válidos: ${exts}`;
  }
  if (codes.has('file-too-large')) return 'El archivo es demasiado grande';
  return 'No se pudo cargar el archivo';
}

export function FileDropzone({ label, accept, onDrop, uploaded, loading = false, maxFiles = 1, fileName }: FileDropzoneProps) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept,
    maxFiles,
    multiple: maxFiles !== 1,
    onDrop,
    onDropRejected: (rejections) => toast.error(describeRejection(rejections, accept, maxFiles)),
    disabled: loading,
  });

  return (
    <div
      {...getRootProps()}
      className={`
        border-2 border-dashed rounded-lg p-6 text-center transition-all duration-200 ease-[var(--ease-spring)]
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
        ${loading ? 'cursor-wait opacity-80' : 'cursor-pointer'}
        ${isDragActive ? 'border-brand bg-brand/5 scale-[1.03] shadow-md' : 'border-border bg-muted/40 hover:border-brand/50 hover:bg-brand/5'}
        ${uploaded ? 'border-success bg-success/5' : ''}
        ${loading ? 'border-brand bg-brand/5' : ''}
      `}
    >
      <input {...getInputProps({ 'aria-label': label })} />

      {loading ? (
        <div className="flex flex-col items-center text-brand">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <p className="font-semibold text-foreground">{label}</p>
          <p className="text-sm">Esto puede tardar unos segundos, no cierres ni vuelvas a subir el archivo</p>
        </div>
      ) : uploaded ? (
        <div className="flex flex-col items-center text-success">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-success/10">
            <CheckCircle className="w-6 h-6" />
          </div>
          <p className="font-semibold text-foreground">{label}</p>
          <p className="text-sm">Subido correctamente</p>
          {fileName && (
            <p className="mt-0.5 max-w-full truncate text-xs text-muted-foreground" title={fileName}>
              {fileName}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">Haz clic o arrastra otro para reemplazarlo</p>
        </div>
      ) : (
        <div className="flex flex-col items-center text-muted-foreground">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
            <Upload className="w-6 h-6" />
          </div>
          <p className="font-semibold text-foreground">{label}</p>
          <p className="text-sm">Arrastra o haz clic</p>
        </div>
      )}
    </div>
  );
}
