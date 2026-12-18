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
      <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 text-sm text-slate-500">
        در حال بررسی دسترسی پنل مدیریت...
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
