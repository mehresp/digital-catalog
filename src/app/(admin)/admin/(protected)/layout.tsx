'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AdminShell } from '@/modules/authentication/presentation/AdminShell';
import { adminFetch } from '@/shared/http/admin-client';

interface AdminSessionPayload {
  user: {
    id: string;
    username: string;
  };
  csrfToken: string;
  business?: {
    name: string;
    slug: string;
  } | null;
}

export default function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<AdminSessionPayload | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const res = await adminFetch<AdminSessionPayload>('/api/admin/auth/session');
      setSession(res.data);
    } catch {
      setSession(null);
      router.replace('/admin/login');
    }
  }, [router]);

  useEffect(() => {
    void loadSession();
    const onRefresh = () => {
      void loadSession();
    };
    window.addEventListener('dc:admin-refresh', onRefresh);
    return () => {
      window.removeEventListener('dc:admin-refresh', onRefresh);
    };
  }, [loadSession]);

  if (!session) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-4 text-slate-300">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.28),transparent_75%)]"
        />
        <div className="relative flex flex-col items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/40 bg-blue-600/15 shadow-[0_0_28px_-6px_rgba(37,99,235,0.7)]">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-300" />
          </div>
          <p className="text-sm font-medium">در حال بررسی دسترسی پنل مدیریت...</p>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      username={session.user.username}
      csrfToken={session.csrfToken}
      businessName={session.business?.name ?? 'کاتالوگ دیجیتال'}
      catalogSlug={session.business?.slug ?? null}
    >
      {children}
    </AdminShell>
  );
}
