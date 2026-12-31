'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import apiClient from '@/lib/api-client';
import { useSunatStatusStore, type SunatStatus } from '@/lib/sunat-status-store';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  /** Trazado SVG del icono (el mismo del diseño aprobado). */
  d: string;
}

const ICON_PLEGAR = 'M3 5h18v14H3z M9 5v14';
const ICON_SALIR = 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9';

/** Icono de 18 px con el trazo del diseño (1.8). */
function PathIcon({ d }: { d: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}

const WORK: NavItem[] = [
  { href: '/comprobantes', label: 'Comprobantes', d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h6' },
  { href: '/comprobantes/nuevo', label: 'Nuevo comprobante', d: 'M12 5v14 M5 12h14' },
  { href: '/reportes', label: 'Reportes y descargas', d: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2' },
];
const ADMIN: NavItem[] = [
  { href: '/usuarios', label: 'Usuarios', d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8' },
];
const ACCOUNT: NavItem[] = [
  { href: '/configuracion', label: 'Configuración', d: 'M4 6h10 M18 6h2 M4 12h4 M12 12h8 M4 18h12 M20 18h0 M14 4v4 M10 10v4 M16 16v4' },
];

const STORAGE_KEY = 'saturno.sidebar.collapsed';

// Preferencia "menú plegado" guardada en el navegador. useSyncExternalStore evita desajustes
// de hidratación: el servidor siempre pinta desplegado y el cliente ajusta tras montar.
const COLLAPSE_EVENT = 'saturno:sidebar';
function subscribeCollapsed(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(COLLAPSE_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(COLLAPSE_EVENT, cb);
  };
}
function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Estado de SUNAT, visible en todas las páginas; se consulta cada 30 s. */
function useSunatStatus(): SunatStatus {
  const status = useSunatStatusStore((s) => s.status);
  const setStatus = useSunatStatusStore((s) => s.setStatus);
  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await apiClient.get('/api/sunat-status');
        if (alive) setStatus(res.data.status === 'up' ? 'up' : 'down');
      } catch {
        if (alive) setStatus('down');
      }
    };
    check();
    const id = setInterval(check, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [setStatus]);
  return status;
}

function initials(name?: string) {
  const parts = (name || 'Saturno').trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || 'S';
}

function NavGroup({
  title,
  items,
  activeHref,
  collapsed,
  onNavigate,
}: {
  title: string;
  items: NavItem[];
  activeHref?: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      {collapsed ? (
        <div className="mx-3 mt-3 h-px bg-white/10" aria-hidden />
      ) : (
        <div className="px-3 pb-1 pt-4 text-[11px] tracking-[0.1em] text-[#8F98A3]">
          {title}
        </div>
      )}
      {items.map(({ href, label, d }) => {
        const active = href === activeHref;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
              active
                ? 'bg-[#232A33] text-white shadow-[inset_3px_0_0_#E0642A]'
                : 'text-[#C9CFD6] hover:bg-[#1E252D] hover:text-white',
            )}
          >
            <PathIcon d={d} />
            {!collapsed && <span className="truncate">{label}</span>}
          </Link>
        );
      })}
    </div>
  );
}

function SidebarBody({
  collapsed,
  onToggle,
  onNavigate,
  tourIds = false,
}: {
  collapsed: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  /** Solo la barra de escritorio lleva los ids que usa el recorrido guiado (evita ids repetidos). */
  tourIds?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const sunat = useSunatStatus();
  const isAdmin = user?.role === 'ADMIN';

  // Solo un enlace activo: gana el href más específico que coincida.
  const all = [...WORK, ...(isAdmin ? ADMIN : []), ...ACCOUNT];
  const activeHref = all
    .filter((l) => pathname === l.href || pathname.startsWith(l.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const handleLogout = async () => {
    try {
      await logout();
      router.push('/login');
    } catch {
      toast.error('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  };

  const sunatLabel =
    sunat === 'up' ? 'SUNAT disponible' : sunat === 'down' ? 'SUNAT no disponible' : 'Comprobando SUNAT…';

  const rowBase =
    'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-[#C9CFD6] transition-colors hover:bg-[#1E252D] hover:text-white';

  return (
    <div className="flex h-full flex-col gap-1 px-3 py-4">
      <Link
        href="/comprobantes"
        onClick={onNavigate}
        aria-label="Saturno Transportes, ir a Comprobantes"
        className={cn('mb-3 flex items-center px-2 py-1.5', collapsed && 'justify-center px-0')}
      >
        <Image
          src="/logo-oscuro.svg"
          alt=""
          width={157}
          height={64}
          unoptimized
          priority
          className={cn('h-auto', collapsed ? 'w-10' : 'w-[190px]')}
        />
      </Link>

      <nav id={tourIds ? 'tour-sidebar' : undefined} aria-label="Principal" className="flex flex-col gap-1">
        <NavGroup title="TRABAJO" items={WORK} activeHref={activeHref} collapsed={collapsed} onNavigate={onNavigate} />
        {isAdmin && (
          <NavGroup title="ADMINISTRACIÓN" items={ADMIN} activeHref={activeHref} collapsed={collapsed} onNavigate={onNavigate} />
        )}
        <NavGroup title="CUENTA" items={ACCOUNT} activeHref={activeHref} collapsed={collapsed} onNavigate={onNavigate} />
      </nav>

      <div className="flex-1" />

      <div
        id={tourIds ? 'tour-sunat' : undefined}
        role="status"
        title="Estado del servicio de SUNAT"
        className={cn('mx-1 mb-2 flex items-center gap-2.5 rounded-lg bg-[#1E252D] px-2.5 py-[9px]', collapsed && 'justify-center')}
      >
        <span
          className={cn(
            'h-[9px] w-[9px] shrink-0 rounded-full',
            sunat === 'up' && 'bg-[#3DBE86] shadow-[0_0_0_3px_rgba(61,190,134,0.22)]',
            sunat === 'down' && 'animate-pulse bg-[#F0675A] shadow-[0_0_0_3px_rgba(240,103,90,0.22)]',
            sunat === null && 'bg-[#8F98A3]',
          )}
        />
        {collapsed ? <span className="sr-only">{sunatLabel}</span> : <span className="text-[13px] text-[#C9CFD6]">{sunatLabel}</span>}
      </div>

      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? 'Desplegar el menú lateral' : 'Plegar el menú lateral'}
          aria-expanded={!collapsed}
          className={cn(rowBase, 'cursor-pointer')}
        >
          <PathIcon d={ICON_PLEGAR} />
          {!collapsed && <span>Plegar menú</span>}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          handleLogout();
        }}
        aria-label="Cerrar sesión"
        className={cn(rowBase, 'cursor-pointer')}
      >
        <PathIcon d={ICON_SALIR} />
        {!collapsed && <span>Cerrar sesión</span>}
      </button>

      {user && (
        <div className={cn('mt-2 flex items-center gap-2.5 border-t border-[#2A323C] px-2 pt-3', collapsed && 'justify-center px-0')}>
          <div
            aria-hidden
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2A323C] text-xs font-semibold text-white"
          >
            {initials(user.nombreEmpresa)}
          </div>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-medium text-white">{user.nombreEmpresa || 'Empresa'}</div>
              <div className="font-mono text-xs text-[#8F98A3]">
                {isAdmin ? 'Administrador' : `RUC ${user.ruc}`}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Si el menú lateral está plegado (lo usan otras piezas fijas, como la bandeja de descargas). */
export function useSidebarCollapsed() {
  return useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
}

export function AppSidebar() {
  const collapsed = useSidebarCollapsed();
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggle = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, readCollapsed() ? '0' : '1');
    } catch {
      /* sin almacenamiento: no se recuerda */
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  }, []);

  // Escape cierra el menú móvil (al navegar se cierra desde los propios enlaces).
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  return (
    <>
      {/* Escritorio: barra lateral fija */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 bg-[#14181E] transition-[width] duration-300 ease-[var(--ease-smooth)] md:block',
          collapsed ? 'w-[72px]' : 'w-[244px]',
        )}
      >
        <SidebarBody collapsed={collapsed} onToggle={toggle} tourIds />
      </aside>

      {/* Móvil: barra superior con botón de menú */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#14181E] px-3 md:hidden">
        <Link href="/comprobantes" aria-label="Saturno Transportes, ir a Comprobantes">
          <Image src="/logo-oscuro.svg" alt="" width={157} height={64} unoptimized priority className="h-9 w-auto" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={mobileOpen}
          aria-controls="menu-movil"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-white hover:bg-[#1E252D]"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
      </header>

      {/* Móvil: panel que se desliza desde la izquierda */}
      <div
        className={cn('fixed inset-0 z-50 md:hidden', mobileOpen ? 'pointer-events-auto' : 'pointer-events-none')}
        inert={!mobileOpen}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className={cn('absolute inset-0 bg-black/40 transition-opacity duration-300', mobileOpen ? 'opacity-100' : 'opacity-0')}
        />
        <div
          id="menu-movil"
          role="dialog"
          aria-modal="true"
          aria-label="Menú"
          className={cn(
            'absolute inset-y-0 left-0 w-[264px] max-w-[85vw] bg-[#14181E] transition-transform duration-300 ease-[var(--ease-smooth)]',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
            className="absolute right-2 top-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#C9CFD6] hover:bg-[#1E252D] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          <SidebarBody collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>
    </>
  );
}
