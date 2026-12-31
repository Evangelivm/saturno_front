'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui/input';

export interface Empresa {
  ruc: string;
  nombre: string;
}

interface EmpresaComboboxProps {
  id: string;
  usuarios: { ruc: string; nombreEmpresa?: string | null }[];
  value: Empresa | null;
  onChange: (empresa: Empresa | null) => void;
  placeholder?: string;
}

const MIN_CHARS = 2;
const MAX_RESULTS = 20;

/**
 * Selector de empresa con búsqueda por nombre o RUC. Una vez elegida, se muestra
 * como una "chip" con botón para quitarla. Soporta teclado: ↑ ↓ Enter Escape.
 */
export function EmpresaCombobox({ id, usuarios, value, onChange, placeholder }: EmpresaComboboxProps) {
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < MIN_CHARS) return [];
    return usuarios
      .filter((u) => u.ruc.includes(q) || (u.nombreEmpresa ?? '').toLowerCase().includes(q))
      .slice(0, MAX_RESULTS)
      .map((u) => ({ ruc: u.ruc, nombre: u.nombreEmpresa ?? u.ruc }));
  }, [usuarios, query]);

  const select = (empresa: Empresa) => {
    onChange(empresa);
    setQuery('');
    setOpen(false);
  };

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-input bg-secondary/50 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{value.nombre}</p>
          <p className="text-xs text-muted-foreground">RUC: {value.ruc}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={`Quitar ${value.nombre}`}
          className="ml-2 shrink-0 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const showList = open && results.length > 0;

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <Input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            select(results[active]);
          } else if (e.key === 'Escape') {
            // Cierra solo la lista, no el diálogo que la contiene.
            e.preventDefault();
            setOpen(false);
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          // Evita que el input pierda el foco al hacer clic en una opción.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-lg"
        >
          {results.map((r, i) => (
            <li
              key={r.ruc}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onClick={() => select(r)}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer border-b border-border px-3 py-2 last:border-0 ${
                i === active ? 'bg-accent' : ''
              }`}
            >
              <p className="truncate text-sm font-medium">{r.nombre}</p>
              <p className="text-xs text-muted-foreground">RUC: {r.ruc}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
