'use client';

import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

/** Archivos elegidos por el usuario. Viven en la página para que la lista lateral y el botón de envío los vean. */
export interface ArchivosElegidos {
  factura: File | null;
  xml: File | null;
  guia: File[];
  ordenCompra: File | null;
}

export const ARCHIVOS_VACIOS: ArchivosElegidos = { factura: null, xml: null, guia: [], ordenCompra: null };

const PDF = { 'application/pdf': ['.pdf'] };
const XML = { 'application/xml': ['.xml'], 'text/xml': ['.xml'] };
const PDF_O_FOTO = { 'application/pdf': ['.pdf'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] };

interface Props {
  /** true hasta que SUNAT responda: las casillas se ven pero no se pueden usar. */
  bloqueado: boolean;
  requiereGuia: boolean;
  archivos: ArchivosElegidos;
  onChange: (a: ArchivosElegidos) => void;
}

interface FilaProps {
  label: string;
  accept: Record<string, string[]>;
  files: File[];
  multiple?: boolean;
  noAplica?: boolean;
  bloqueado: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
}

function Fila({ label, accept, files, multiple, noAplica, bloqueado, onAdd, onRemove }: FilaProps) {
  const hecho = files.length > 0;
  const off = bloqueado || !!noAplica;
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept,
    maxFiles: multiple ? 10 : 1,
    multiple: !!multiple,
    noClick: true,
    noKeyboard: true,
    disabled: off,
    onDrop: onAdd,
    onDropRejected: () => toast.error('Tipo de archivo no permitido para esta casilla'),
  });

  const tag = noAplica ? 'no aplica' : hecho ? 'subido' : 'obligatorio';
  return (
    <div
      {...getRootProps()}
      className={cn(
        'flex flex-wrap items-center gap-3 border-t border-border py-3 transition-colors',
        off && 'opacity-55',
        isDragActive && 'bg-brand/5',
      )}
    >
      <input {...getInputProps({ 'aria-label': label })} />
      <div className="min-w-[12rem] flex-1">
        <p className="font-medium">
          {label}{' '}
          <span className={cn('text-xs font-semibold', noAplica ? 'text-muted-foreground' : hecho ? 'text-success' : 'text-warning-strong')}>· {tag}</span>
        </p>
        {hecho ? (
          <ul className="mt-0.5 space-y-0.5">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 font-mono text-sm text-muted-foreground">
                <span className="truncate">{f.name}</span>
                {(multiple || files.length > 0) && (
                  <button
                    type="button"
                    onClick={() => onRemove(i)}
                    aria-label={`Quitar ${f.name}`}
                    className="shrink-0 cursor-pointer font-sans text-xs underline underline-offset-2 hover:text-destructive"
                  >
                    Quitar
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-0.5 font-mono text-sm text-muted-foreground">
            {noAplica ? 'No se pide para este tipo de operación' : bloqueado ? 'Disponible después de validar con SUNAT' : 'Arrastra el archivo o elige uno'}
          </p>
        )}
        {multiple && files.length > 1 && <p className="mt-1 text-xs text-muted-foreground">Se unirán en un solo PDF al enviar.</p>}
      </div>
      {!noAplica && (!hecho || multiple) && (
        <button
          type="button"
          onClick={open}
          disabled={off}
          className="h-9 cursor-pointer rounded-lg border border-input bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed"
        >
          {hecho ? 'Agregar otro' : 'Elegir archivo'}
        </button>
      )}
    </div>
  );
}

/** Parte 3 del formulario: los cuatro documentos. */
export function DocumentosSection({ bloqueado, requiereGuia, archivos, onChange }: Props) {
  const set = (parcial: Partial<ArchivosElegidos>) => onChange({ ...archivos, ...parcial });
  return (
    <section id="tour-upload" className="p-5 sm:p-6">
      <h2 className="text-base font-semibold">
        <span className="mr-2 font-mono text-brand">3</span>Documentos
      </h2>
      <p className="mb-3 mt-1 text-sm text-muted-foreground">
        {bloqueado
          ? 'Se habilita cuando SUNAT acepte el comprobante.'
          : 'Sube cada archivo en su casilla. La guía y la orden de compra pueden ser PDF o foto.'}
      </p>
      <Fila label="Factura (PDF)" accept={PDF} files={archivos.factura ? [archivos.factura] : []} bloqueado={bloqueado}
        onAdd={(f) => set({ factura: f[0] ?? null })} onRemove={() => set({ factura: null })} />
      <Fila label="Factura (XML)" accept={XML} files={archivos.xml ? [archivos.xml] : []} bloqueado={bloqueado}
        onAdd={(f) => set({ xml: f[0] ?? null })} onRemove={() => set({ xml: null })} />
      <Fila label="Guía de remisión" accept={PDF_O_FOTO} files={archivos.guia} multiple noAplica={!requiereGuia} bloqueado={bloqueado}
        onAdd={(f) => set({ guia: [...archivos.guia, ...f].slice(0, 10) })} onRemove={(i) => set({ guia: archivos.guia.filter((_, k) => k !== i) })} />
      <Fila label="Orden de compra" accept={PDF_O_FOTO} files={archivos.ordenCompra ? [archivos.ordenCompra] : []} bloqueado={bloqueado}
        onAdd={(f) => set({ ordenCompra: f[0] ?? null })} onRemove={() => set({ ordenCompra: null })} />
    </section>
  );
}
