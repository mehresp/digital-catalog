'use client';

import { useEffect, useState } from 'react';

type HomeState = 'loading' | 'empty' | 'error';

export default function HomePage() {
  const [state, setState] = useState<HomeState>('loading');

  useEffect(() => {
    let cancelled = false;

    async function loadPrimaryBusiness() {
      try {
        const res = await fetch('/api/public/primary-business', {
          cache: 'no-store',
        });
        if (!res.ok) {
          if (!cancelled) setState('error');
          return;
        }
        const payload = (await res.json()) as { data?: { slug?: string | null } };
        const slug = payload?.data?.slug;
        if (slug) {
          window.location.replace(`/c/${encodeURIComponent(slug)}`);
          return;
        }
        if (!cancelled) setState('empty');
      } catch {
        if (!cancelled) setState('error');
      }
    }

    void loadPrimaryBusiness();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'loading') {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <p className="text-sm text-slate-500">در حال بارگذاری کاتالوگ...</p>
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">خطا در برقراری ارتباط با سرور</h1>
        <p className="mt-2 text-sm text-slate-600">
          امکان دریافت اطلاعات کاتالوگ وجود ندارد. لطفاً کمی بعد دوباره تلاش کنید.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold text-slate-900">کاتالوگ دیجیتال مبتنی بر QR</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        هنوز کسب‌وکار فعالی برای این استقرار راه‌اندازی نشده است. لطفاً راه‌اندازی اولیه را از طریق
        صفحه نصب یا اسکریپت‌های مدیریتی انجام دهید.
      </p>
    </main>
  );
}
