'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [ruc, setRuc] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(ruc, password);
      router.push('/comprobantes');
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4 py-10">
      <div className="w-full max-w-4xl space-y-4">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-card shadow-sm md:grid-cols-2">
          <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-8 sm:p-10">
            <div className="flex flex-col items-center gap-1.5 text-center">
              <Image
                src="/logo.svg"
                alt="Saturno Transportes"
                width={157}
                height={64}
                priority
                unoptimized
                className="h-14 w-auto"
              />
              <h1 className="mt-3 text-2xl font-semibold tracking-tight">Bienvenido de nuevo</h1>
              <p className="text-sm text-muted-foreground">Ingresa con el RUC de tu empresa</p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/25 bg-destructive/8 p-3 text-sm font-medium text-destructive"
              >
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="ruc">RUC</Label>
              <Input
                id="ruc"
                type="text"
                placeholder="20123456789"
                value={ruc}
                onChange={(e) => setRuc(e.target.value.replace(/\D/g, ''))}
                maxLength={11}
                inputMode="numeric"
                autoComplete="username"
                autoFocus
                required
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <PasswordInput
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? 'Iniciando sesión...' : 'Ingresar'}
            </Button>
          </form>

          {/* Panel de marca. Para usar una foto de la flota: poner el archivo en public/ y
              reemplazar este contenido por un <Image fill className="object-cover" />. */}
          <div className="relative hidden min-h-[360px] flex-col justify-between overflow-hidden bg-[#14181E] p-10 md:flex">
            <Image
              src="/logo-oscuro.svg"
              alt=""
              width={157}
              height={64}
              unoptimized
              className="h-auto w-40"
            />
            <div>
              <p className="text-2xl font-semibold leading-snug text-white">
                Tus comprobantes y guías, validados y ordenados en un solo lugar.
              </p>
              <p className="mt-3 text-sm text-[#C9CFD6]">
                Sube, consulta y descarga los documentos de tus servicios con Saturno.
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          ¿Sin cuenta o sin contraseña? Las cuentas las crea y restablece Saturno: pídelo a tu contacto.
        </p>
      </div>
    </div>
  );
}
