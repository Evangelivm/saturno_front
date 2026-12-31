'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { DownloadsTray } from '@/components/layout/downloads-tray';
import { HelpButton } from '@/components/layout/help-button';

// El asistente (ChatWidget) está deshabilitado hasta nuevo aviso. El componente y los
// endpoints siguen en el código; para volver a activarlo basta montar
// <ChatWidget key={user.id} /> aquí (import desde '@/components/chat/chat-widget').

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background md:flex">
      <AppSidebar />
      <main className="min-w-0 flex-1">{children}</main>
      <DownloadsTray />
      <HelpButton />
    </div>
  );
}
