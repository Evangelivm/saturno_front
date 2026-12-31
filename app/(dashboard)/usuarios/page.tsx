'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Sheet } from '@/components/ui/sheet';
import { UserPlus, Trash2, RotateCcw, Search, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { SkeletonRows } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { toast } from 'sonner';
import apiClient from '@/lib/api-client';
import { fileDateInLima, formatInstant, limaRange } from '@/lib/dates';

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
  return (
    <div className="flex items-center gap-1">
      <button
        onClick={() => onAsk({ id: u.id, kind: 'reset', name: u.nombreEmpresa || u.ruc })}
        disabled={isLoading}
        aria-label={`Resetear contraseña de ${u.nombreEmpresa || u.ruc}`}
        title="Resetear contraseña"
        className="rounded p-3 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2 cursor-pointer"
      >
        <RotateCcw className="h-4 w-4" />
      </button>
      <button
        onClick={() => onAsk({ id: u.id, kind: 'delete', name: u.nombreEmpresa || u.ruc })}
        disabled={isLoading}
        aria-label={`Eliminar usuario ${u.nombreEmpresa || u.ruc}`}
        title="Eliminar usuario"
        className="rounded p-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2 cursor-pointer"
      >
        <Trash2 className="h-4 w-4" />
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
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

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
    // «Último ingreso» se filtra por días de Lima, igual que en el Excel exportado.
    const { gte: from, lt: to } = limaRange(dateFrom || null, dateTo || null);

    return usuarios.filter((u) => {
      if (term && !u.ruc.toLowerCase().includes(term) && !(u.nombreEmpresa || '').toLowerCase().includes(term)) {
        return false;
      }
      if (roleFilter && u.role !== roleFilter) return false;
      if (from || to) {
        if (!u.lastLoginAt) return false;
        const lastLogin = new Date(u.lastLoginAt);
        if (from && lastLogin < from) return false;
        if (to && lastLogin >= to) return false;
      }
      return true;
    });
  }, [usuarios, search, roleFilter, dateFrom, dateTo]);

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
      toast.success('Usuario creado. Ingresa con la contraseña de proveedores.');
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
      toast.success('Usuario eliminado');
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
      toast.success('Contraseña restablecida a la contraseña de proveedores. La persona puede cambiarla en Configuración.');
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
          ...(dateFrom ? { from: dateFrom } : {}),
          ...(dateTo ? { to: dateTo } : {}),
        },
        responseType: 'blob',
      });
      const fileName = `usuarios_${fileDateInLima()}.xlsx`;
      triggerDownload(response.data, fileName);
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

  return (
    <PageContainer size="xl">
      <PageHeader
        className="mb-5 sm:mb-6"
        title="Usuarios"
        actions={
          <>
          <Button
            onClick={handleExportExcel}
            disabled={exporting}
            variant="outline"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Descargando...' : 'Exportar a Excel'}</span>
          </Button>
          <Button onClick={openSheet}>
            <UserPlus className="h-4 w-4" />
            <span>Nuevo usuario</span>
          </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por RUC o empresa..."
                className="pl-9"
              />
            </div>
            <Select aria-label="Filtrar por rol" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">Todos los roles</option>
              <option value="ADMIN">Administrador</option>
              <option value="USUARIO">Usuario</option>
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} title="Último ingreso desde" />
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} title="Último ingreso hasta" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            El rango de fechas filtra por último ingreso. Mostrando {filteredUsuarios.length} de {usuarios.length} usuarios.
          </p>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 mb-4 text-sm text-destructive bg-destructive/8 border border-destructive/25 rounded-md font-medium">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          {filteredUsuarios.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {usuarios.length === 0 ? 'No hay usuarios registrados' : 'Ningún usuario coincide con el filtro'}
            </p>
          ) : (
            <>
              {/* Vista desktop — tabla */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">RUC</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Empresa</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Rol</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Estado</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Fecha Creación</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Primer Ingreso</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Último Ingreso</th>
                      <th className="text-left font-medium text-muted-foreground py-3 px-2">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsuarios.map((u) => {
                      const isOwn = u.id === user?.id;
                      const isLoading = actionLoading === u.id;
                      return (
                        <tr key={u.id} className="border-b last:border-0">
                          <td className="py-3 px-2 font-mono">{u.ruc}</td>
                          <td className="py-3 px-2">{u.nombreEmpresa || '—'}</td>
                          <td className="py-3 px-2">
                            <Badge variant={u.role === 'ADMIN' ? 'brand' : 'neutral'}>
                              {u.role === 'ADMIN' ? 'Administrador' : 'Usuario'}
                            </Badge>
                          </td>
                          <td className="py-3 px-2">
                            <Badge variant={u.isActive ? 'success' : 'destructive'}>
                              {u.isActive ? 'Activo' : 'Inactivo'}
                            </Badge>
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">{formatInstant(u.createdAt, 'date')}</td>
                          <td className="py-3 px-2 text-muted-foreground">{formatFechaHora(u.firstLoginAt)}</td>
                          <td className="py-3 px-2 text-muted-foreground">{formatFechaHora(u.lastLoginAt)}</td>
                          <td className="py-3 px-2">
                            <Actions u={u} isOwn={isOwn} isLoading={isLoading} onAsk={ask} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Vista móvil — tarjetas */}
              <div className="md:hidden divide-y divide-border">
                {filteredUsuarios.map((u) => {
                  const isOwn = u.id === user?.id;
                  const isLoading = actionLoading === u.id;
                  return (
                    <div key={u.id} className="py-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{u.nombreEmpresa || '—'}</p>
                          <p className="text-xs font-mono text-muted-foreground">{u.ruc}</p>
                        </div>
                        <Actions u={u} isOwn={isOwn} isLoading={isLoading} onAsk={ask} />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant={u.role === 'ADMIN' ? 'brand' : 'neutral'}>
                          {u.role === 'ADMIN' ? 'Administrador' : 'Usuario'}
                        </Badge>
                        <Badge variant={u.isActive ? 'success' : 'destructive'}>
                          {u.isActive ? 'Activo' : 'Inactivo'}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{formatInstant(u.createdAt, 'date')}</span>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>Primer ingreso: {formatFechaHora(u.firstLoginAt)}</p>
                        <p>Último ingreso: {formatFechaHora(u.lastLoginAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        destructive={pending?.kind === 'delete'}
        loading={actionLoading !== null}
        title={pending?.kind === 'delete' ? '¿Eliminar usuario?' : '¿Resetear contraseña?'}
        description={
          pending?.kind === 'delete'
            ? `Se eliminará a ${pendingName}. Esta acción no se puede deshacer.`
            : `La contraseña de ${pendingName} volverá a la contraseña de proveedores y la actual dejará de funcionar. La persona podrá cambiarla en Configuración.`
        }
        confirmLabel={pending?.kind === 'delete' ? 'Eliminar' : 'Resetear'}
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
