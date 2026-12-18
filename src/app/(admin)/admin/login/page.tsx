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
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
        <p className="text-sm text-slate-500">در حال بارگذاری...</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold text-slate-900">ورود مدیر کاتالوگ</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            برای مدیریت محصولات، تنظیمات و دریافت QR وارد شوید.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
