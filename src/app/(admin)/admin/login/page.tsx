'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LoginForm } from '@/modules/authentication/presentation/LoginForm';

export default function AdminLoginPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const res = await fetch('/api/admin/auth/session', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          router.replace('/admin/dashboard');
          return;
        }
      } catch {
        // Show login form if session check fails
      }
      if (!cancelled) {
        setReady(true);
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready) {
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
          <p className="text-sm font-medium text-slate-300">در حال بارگذاری...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-4 py-12 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_65%_55%_at_50%_-5%,rgba(37,99,235,0.32),rgba(56,189,248,0.08)_45%,transparent_75%)]"
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-800/95 bg-[#0b1222]/90 p-6 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-transparent via-blue-500 to-transparent"
        />
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/40 bg-blue-600/15 text-sky-300 shadow-[0_0_28px_-6px_rgba(37,99,235,0.7)]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            پنل مدیریت کاتالوگ
          </span>
          <h1 className="mt-3 text-xl font-extrabold text-white sm:text-2xl">ورود مدیر کاتالوگ</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            برای مدیریت محصولات، تنظیمات و دریافت QR وارد شوید.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
