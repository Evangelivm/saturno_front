'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { UserPlus, Trash2, RotateCcw, Search, Download } from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { SkeletonRows } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from 'sonner';
import apiClient from '@/lib/api-client';
import { fileDateInLima, formatInstant } from '@/lib/dates';
import { cn } from '@/lib/utils';

interface UsuarioItem {
  id: string;
  ruc: string;
  nombreEmpresa?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  firstLoginAt: string | null;
  lastLoginAt: string | null;
}

function formatFechaHora(value: string | null) {
  return formatInstant(value, 'datetime', 'Nunca');
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

type PendingAction = { id: string; kind: 'delete' | 'reset'; name: string } | null;

function Actions({ u, isOwn, isLoading, onAsk }: {
  u: UsuarioItem;
  isOwn: boolean;
  isLoading: boolean;
  onAsk: (a: NonNullable<PendingAction>) => void;
}) {
  if (isOwn) return <span className="text-xs text-muted-foreground">Cuenta propia</span>;
  const name = u.nombreEmpresa || u.ruc;
  return (
    <div className="flex items-center gap-0.5">
      <button
        onClick={() => onAsk({ id: u.id, kind: 'reset', name })}
        disabled={isLoading}
        aria-label={`Resetear la contraseña de ${name}`}
        title="Resetear contraseña"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#3F4650] transition-colors hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </button>
      <button
        onClick={() => onAsk({ id: u.id, kind: 'delete', name })}
        disabled={isLoading}
        aria-label={`Eliminar a ${name}`}
        title="Eliminar usuario"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </button>
    </div>
  );
}

export default function UsuariosPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // `pending` se conserva mientras el diálogo anima su salida (el texto no parpadea).
  const [pending, setPending] = useState<PendingAction>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const ask = (a: NonNullable<PendingAction>) => {
    setPending(a);
    setConfirmOpen(true);
  };
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Panel lateral "Nuevo usuario"
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newRuc, setNewRuc] = useState('');
  const [newNombre, setNewNombre] = useState('');
  const [newRole, setNewRole] = useState<'USUARIO' | 'ADMIN'>('USUARIO');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  // Aviso verde de confirmación (como en el diseño); se oculta solo a los 6 segundos.
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(id);
  }, [notice]);

  useEffect(() => {
    if (authLoading) return;

    if (user?.role !== 'ADMIN') {
      router.push('/comprobantes');
      return;
    }

    const fetchUsuarios = async () => {
      try {
        const response = await apiClient.get('/api/auth/users');
        setUsuarios(response.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Error al cargar usuarios');
      } finally {
        setLoading(false);
      }
    };

    fetchUsuarios();
  }, [user, authLoading, router]);

  const filteredUsuarios = useMemo(() => {
    const term = search.trim().toLowerCase();

    return usuarios.filter((u) => {
      if (term && !u.ruc.toLowerCase().includes(term) && !(u.nombreEmpresa || '').toLowerCase().includes(term)) {
        return false;
      }
      if (roleFilter && u.role !== roleFilter) return false;
      return true;
    });
  }, [usuarios, search, roleFilter]);

  const fetchUsuarios = async () => {
    const response = await apiClient.get('/api/auth/users');
    setUsuarios(response.data);
  };

  const openSheet = () => {
    setNewRuc('');
    setNewNombre('');
    setNewRole('USUARIO');
    setCreateError('');
    setSheetOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      await apiClient.post('/api/auth/users', {
        ruc: newRuc,
        nombreEmpresa: newNombre.trim() || undefined,
        role: newRole,
      });
      setSheetOpen(false);
      setNotice('Usuario creado. Ya puede ingresar con su RUC.');
      await fetchUsuarios();
    } catch (err: any) {
      setCreateError(err.response?.data?.message || 'Error al crear usuario');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    setActionLoading(id);
    try {
      await apiClient.delete(`/api/auth/users/${id}`);
      setUsuarios((prev) => prev.filter((u) => u.id !== id));
      setNotice(`${pending?.name ?? 'El usuario'} fue eliminado.`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error al eliminar usuario');
    } finally {
      setConfirmOpen(false);
      setActionLoading(null);
    }
  };

  const handleResetPassword = async (id: string) => {
    setActionLoading(id);
    try {
      await apiClient.put(`/api/auth/users/${id}/reset-password`);
      setNotice(`Contraseña de ${pending?.name ?? 'la persona'} restablecida a la contraseña de proveedores.`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error al resetear contraseña');
    } finally {
      setConfirmOpen(false);
      setActionLoading(null);
    }
  };

  const pendingName = pending?.name ?? 'este usuario';

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const response = await apiClient.get('/api/auth/users/export', {
        params: {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
        },
        responseType: 'blob',
      });
      const fileName = `usuarios_${fileDateInLima()}.xlsx`;
      triggerDownload(response.data, fileName);
      setNotice(`Se descargó ${fileName} con ${filteredUsuarios.length} usuarios.`);
    } catch {
      toast.error('Error al descargar el Excel de usuarios');
    } finally {
      setExporting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <PageContainer size="xl" aria-busy="true">
        <PageHeader title="Usuarios" />
        <Card className="mt-5"><SkeletonRows rows={6} /></Card>
      </PageContainer>
    );
  }

  const nAdmin = usuarios.filter((u) => u.role === 'ADMIN').length;
  const nSinActivar = usuarios.filter((u) => !u.isActive).length;
  const roles: [string, string][] = [
    ['', `Todos (${usuarios.length})`],
    ['ADMIN', `Administradores (${nAdmin})`],
    ['USUARIO', `Usuarios (${usuarios.length - nAdmin})`],
  ];

  return (
    <PageContainer size="xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.01em]">Usuarios</h1>
          <p className="mt-1 text-muted-foreground">
            {usuarios.length} usuarios · {nAdmin} administradores · {nSinActivar} sin activar
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleExportExcel} disabled={exporting} variant="outline">
            <Download className="h-[18px] w-[18px]" strokeWidth={1.8} />
            <span>{exporting ? 'Descargando...' : 'Exportar a Excel'}</span>
          </Button>
          <Button onClick={openSheet}>
            <UserPlus className="h-[18px] w-[18px]" strokeWidth={1.8} />
            <span>Nuevo usuario</span>
          </Button>
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-4 rounded-[10px] bg-success/10 px-4 py-3 font-medium text-success">
          {notice}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-md border border-destructive/25 bg-destructive/10 p-3 text-sm font-medium text-destructive">
          {error}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filtrar por rol" className="flex overflow-hidden rounded-lg border border-input bg-card">
          {roles.map(([value, label]) => (
            <button
              key={value || 'todos'}
              type="button"
              aria-pressed={roleFilter === value}
              onClick={() => setRoleFilter(value)}
              className={cn(
                'h-[38px] cursor-pointer px-3.5 text-sm font-medium transition-colors',
                roleFilter === value ? 'bg-secondary text-secondary-foreground' : 'bg-card text-foreground hover:bg-muted',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex h-10 max-w-[380px] flex-1 basis-[260px] items-center gap-2.5 rounded-lg border border-input bg-card px-3 text-muted-foreground focus-within:border-brand focus-within:ring-2 focus-within:ring-ring">
          <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por RUC o empresa"
            aria-label="Buscar por RUC o empresa"
            className="min-w-0 flex-1 border-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <div className="min-w-[780px]">
          <div className="grid grid-cols-[minmax(230px,1.6fr)_140px_120px_minmax(170px,1.2fr)_96px] gap-3 border-b border-border px-5 py-3 text-xs font-semibold text-muted-foreground">
            <div>Empresa y RUC</div>
            <div>Rol</div>
            <div>Estado</div>
            <div>Último ingreso</div>
            <div className="text-right">Acciones</div>
          </div>
          {filteredUsuarios.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">
              {usuarios.length === 0 ? 'No hay usuarios registrados' : 'Ningún usuario coincide con el filtro'}
            </p>
          ) : (
            filteredUsuarios.map((u) => {
              const isOwn = u.id === user?.id;
              const isLoading = actionLoading === u.id;
              return (
                <div
                  key={u.id}
                  className="grid grid-cols-[minmax(230px,1.6fr)_140px_120px_minmax(170px,1.2fr)_96px] items-center gap-3 border-b border-[#EFEDE8] px-5 py-3 last:border-b-0 hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{u.nombreEmpresa || '—'}</div>
                    <div className="mt-0.5 font-mono text-xs text-muted-foreground">{u.ruc}</div>
                  </div>
                  <div>
                    <span
                      className={cn(
                        'inline-block rounded-xl px-2.5 py-[3px] text-xs font-semibold',
                        u.role === 'ADMIN' ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-[#3F4650]',
                      )}
                    >
                      {u.role === 'ADMIN' ? 'Administrador' : 'Usuario'}
                    </span>
                  </div>
                  <div className={cn('flex items-center gap-2 font-medium', u.isActive ? 'text-success' : 'text-muted-foreground')}>
                    <span className={cn('h-2 w-2 rounded-full', u.isActive ? 'bg-[#2E9E6B]' : 'bg-[#A8A398]')} aria-hidden />
                    {u.isActive ? 'Activo' : 'Inactivo'}
                  </div>
                  <div>
                    <div>{formatFechaHora(u.lastLoginAt)}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">Primer ingreso: {formatInstant(u.firstLoginAt, 'date', 'Nunca')}</div>
                  </div>
                  <div className="flex justify-end">
                    <Actions u={u} isOwn={isOwn} isLoading={isLoading} onAsk={ask} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        destructive={pending?.kind === 'delete'}
        loading={actionLoading !== null}
        title={pending?.kind === 'delete' ? `¿Eliminar a ${pendingName}?` : `¿Resetear la contraseña de ${pendingName}?`}
        description={
          pending?.kind === 'delete'
            ? 'Ya no podrá ingresar. Sus comprobantes y archivos no se borran.'
            : 'Se restablece a la contraseña de proveedores y la actual deja de funcionar. La persona podrá cambiarla en Configuración.'
        }
        confirmLabel={pending?.kind === 'delete' ? 'Eliminar usuario' : 'Resetear contraseña'}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (!pending) return;
          if (pending.kind === 'delete') handleDelete(pending.id);
          else handleResetPassword(pending.id);
        }}
      />

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        dismissible={!creating}
        title="Nuevo usuario"
        description="Crea el acceso de una empresa proveedora."
      >
        <form onSubmit={handleCreate} className="mt-6 flex flex-1 flex-col gap-4">
          {createError && (
            <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/8 p-3 text-sm font-medium text-destructive">
              {createError}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="nuevo-ruc">RUC (11 dígitos)</Label>
            <Input
              id="nuevo-ruc"
              value={newRuc}
              onChange={(e) => setNewRuc(e.target.value.replace(/\D/g, ''))}
              placeholder="20123456789"
              maxLength={11}
              inputMode="numeric"
              required
              className="font-mono"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nuevo-nombre">Nombre de la empresa</Label>
            <Input id="nuevo-nombre" value={newNombre} onChange={(e) => setNewNombre(e.target.value)} placeholder="Empresa S.A.C." />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Rol</p>
            <div role="radiogroup" aria-label="Rol" className="flex gap-2">
              {([['USUARIO', 'Usuario'], ['ADMIN', 'Administrador']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={newRole === value}
                  onClick={() => setNewRole(value)}
                  className={`h-10 flex-1 cursor-pointer rounded-lg border text-sm font-medium transition-colors ${
                    newRole === value ? 'border-brand bg-secondary text-secondary-foreground' : 'border-input bg-card hover:bg-accent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="rounded-lg bg-muted px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
            La cuenta se crea con la contraseña de proveedores. La persona la cambia a su gusto en Configuración.
          </p>
          <div className="flex-1" />
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={() => setSheetOpen(false)} disabled={creating}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={creating || newRuc.length !== 11}>
              {creating ? 'Creando...' : 'Crear usuario'}
            </Button>
          </div>
        </form>
      </Sheet>
    </PageContainer>
  );
}
