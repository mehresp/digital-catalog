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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-4 py-12 text-slate-200">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.28),transparent_75%)]"
      />
      <div className="relative flex flex-col items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/40 bg-blue-600/15 shadow-[0_0_28px_-6px_rgba(37,99,235,0.7)]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-300" />
        </div>
        <p className="text-sm font-medium text-slate-300">در حال بررسی وضعیت ورود...</p>
      </div>
    </main>
  );
}
