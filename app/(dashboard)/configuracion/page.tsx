'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageContainer, PageHeader } from '@/components/layout/page';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { RefreshCw, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { toast } from 'sonner';

interface EsStatus {
  available: boolean;
  cluster?: { status: string; name: string };
  indices?: { comprobantes: number; legacy: number };
  message?: string;
}

interface SyncResult {
  total: number;
  indexed: number;
}

export default function ConfiguracionPage() {
  const { user, loading: authLoading } = useAuth();

  const [esStatus, setEsStatus] = useState<EsStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [syncLoading, setSyncLoading] = useState<'all' | 'comprobantes' | 'legacy' | null>(null);
  const [lastSync, setLastSync] = useState<{ comprobantes?: SyncResult; legacy?: SyncResult } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const response = await apiClient.get('/api/search/status');
      setEsStatus(response.data);
    } catch {
      setEsStatus({ available: false, message: 'No se pudo conectar con el servidor' });
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'ADMIN') fetchStatus();
  }, [user, authLoading, fetchStatus]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Las contraseñas nuevas no coinciden');
      return;
    }
    setChangingPassword(true);
    try {
      await apiClient.put('/api/auth/me/password', { currentPassword, newPassword });
      toast.success('Contraseña actualizada exitosamente');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo cambiar la contraseña');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSync = async (type: 'all' | 'comprobantes' | 'legacy') => {
    setSyncLoading(type);
    try {
      const response = await apiClient.post(`/api/search/sync/${type}`);
      const data = response.data;

      if (type === 'all') {
        setLastSync({ comprobantes: data.comprobantes, legacy: data.legacy });
        toast.success(`Sync completado: ${data.comprobantes.indexed + data.legacy.indexed} documentos indexados`);
      } else {
        setLastSync((prev) => ({ ...prev, [type]: data }));
        toast.success(`Sync completado: ${data.indexed} de ${data.total} documentos indexados`);
      }

      await fetchStatus();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Error al sincronizar');
    } finally {
      setSyncLoading(null);
    }
  };

  if (authLoading) {
    return (
      <PageContainer size="md" className="space-y-6" aria-busy="true">
        <PageHeader title="Configuración" />
        <Card><CardContent className="space-y-4 pt-6"><Skeleton className="h-4 w-40" /><Skeleton className="h-10 max-w-sm" /><Skeleton className="h-10 max-w-sm" /></CardContent></Card>
      </PageContainer>
    );
  }

  return (
    <PageContainer size="lg" className="space-y-6">
      <PageHeader
        title="Configuración"
        description={user?.role === 'ADMIN' ? 'Tu cuenta y el estado de la búsqueda.' : 'Tu cuenta.'}
      />

      <div className={user?.role === 'ADMIN' ? 'grid items-start gap-6 lg:grid-cols-2' : 'max-w-xl'}>
      {/* Cambiar contraseña */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Cambiar contraseña</CardTitle>
          <CardDescription>Usa al menos 8 caracteres.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="current-password">Contraseña actual</Label>
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-password">Nueva contraseña</Label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirmar nueva contraseña</Label>
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <Button type="submit" disabled={changingPassword} className="flex items-center gap-2">
              {changingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              Actualizar contraseña
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Estado de Elasticsearch — solo administradores */}
      {user?.role === 'ADMIN' && (
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
          <div className="space-y-1.5">
            <CardTitle className="text-lg">Búsqueda</CardTitle>
            <CardDescription>El índice que hace rápidas las búsquedas (Elasticsearch). Solo administradores.</CardDescription>
          </div>
          <button
            onClick={fetchStatus}
            disabled={statusLoading}
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50"
            title="Actualizar estado"
            aria-label="Actualizar estado de Elasticsearch"
          >
            <RefreshCw className={`h-4 w-4 ${statusLoading ? 'animate-spin' : ''}`} />
          </button>
        </CardHeader>
        <CardContent className="space-y-4">
          {statusLoading ? (
            <p className="text-sm text-muted-foreground">Verificando conexión...</p>
          ) : esStatus ? (
            <div className="space-y-3">
              {/* Conexión */}
              <div
                role="status"
                className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${esStatus.available ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'}`}
              >
                {esStatus.available ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span>{esStatus.available ? `Conectado · clúster ${esStatus.cluster?.name}` : (esStatus.message || 'No disponible')}</span>
              </div>

              {/* Documentos indexados */}
              {esStatus.available && esStatus.indices && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted rounded-md px-4 py-3">
                    <p className="text-xs text-muted-foreground mb-1">Comprobantes en la búsqueda</p>
                    <p className="font-mono text-2xl font-semibold">{new Intl.NumberFormat('es-PE').format(esStatus.indices.comprobantes)}</p>
                  </div>
                  <div className="bg-muted rounded-md px-4 py-3">
                    <p className="text-xs text-muted-foreground mb-1">Historial anterior en la búsqueda</p>
                    <p className="font-mono text-2xl font-semibold">{new Intl.NumberFormat('es-PE').format(esStatus.indices.legacy)}</p>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Resultado del último sync */}
          {lastSync && (
            <div className="text-xs text-muted-foreground border-t pt-3 space-y-1">
              <p className="font-medium text-foreground">Última sincronización:</p>
              {lastSync.comprobantes && (
                <p>Comprobantes: {lastSync.comprobantes.indexed} / {lastSync.comprobantes.total} en la búsqueda</p>
              )}
              {lastSync.legacy && (
                <p>Historial anterior: {lastSync.legacy.indexed} / {lastSync.legacy.total} en la búsqueda</p>
              )}
            </div>
          )}

          {/* Botones de sync */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              onClick={() => handleSync('all')}
              disabled={syncLoading !== null || !esStatus?.available}
              className="flex items-center gap-2"
            >
              {syncLoading === 'all' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Sincronizar todo
            </Button>

            <Button
              onClick={() => handleSync('comprobantes')}
              disabled={syncLoading !== null || !esStatus?.available}
              variant="outline"
              className="flex items-center gap-2"
            >
              {syncLoading === 'comprobantes' && <Loader2 className="h-4 w-4 animate-spin" />}
              Solo comprobantes
            </Button>

            <Button
              onClick={() => handleSync('legacy')}
              disabled={syncLoading !== null || !esStatus?.available}
              variant="outline"
              className="flex items-center gap-2"
            >
              {syncLoading === 'legacy' && <Loader2 className="h-4 w-4 animate-spin" />}
              Solo historial anterior
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">
            Sincronizar reconstruye la búsqueda desde la base de datos. Puede tardar varios minutos si hay muchos registros.
          </p>
        </CardContent>
      </Card>
      )}
      </div>
    </PageContainer>
  );
}
