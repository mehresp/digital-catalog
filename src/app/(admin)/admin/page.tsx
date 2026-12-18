'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function AdminIndexPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const res = await fetch('/api/admin/auth/session', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (cancelled) return;
        router.replace(res.ok ? '/admin/dashboard' : '/admin/login');
      } catch {
        if (!cancelled) {
          router.replace('/admin/login');
        }
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <p className="text-sm text-slate-500">در حال بررسی وضعیت ورود...</p>
    </main>
  );
}
