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
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-6 text-center text-slate-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.28),transparent_75%)]"
        />
        <div className="relative flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/40 bg-blue-600/15 shadow-[0_0_32px_-4px_rgba(37,99,235,0.65)]">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-300" />
          </div>
          <p className="text-sm font-medium text-slate-300">در حال بارگذاری کاتالوگ...</p>
        </div>
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-6 text-center text-slate-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.22),transparent_75%)]"
        />
        <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-[#0b1222]/90 p-8 shadow-2xl backdrop-blur-xl">
          <h1 className="text-xl font-extrabold text-white">خطا در برقراری ارتباط با سرور</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
            امکان دریافت اطلاعات کاتالوگ وجود ندارد. لطفاً کمی بعد دوباره تلاش کنید.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-6px_rgba(37,99,235,0.75)] transition hover:bg-blue-500"
          >
            تلاش مجدد
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-6 text-center text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.26),transparent_75%)]"
      />
      <div className="relative w-full max-w-lg rounded-3xl border border-slate-800 bg-[#0b1222]/90 p-8 shadow-2xl backdrop-blur-xl sm:p-10">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/35 bg-blue-500/12 text-sky-300">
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
            <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" />
            <path d="m3 7 9 5 9-5M12 22V12" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold text-white">کاتالوگ دیجیتال مبتنی بر QR</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          هنوز کسب‌وکار فعالی برای این استقرار راه‌اندازی نشده است. لطفاً راه‌اندازی اولیه را از طریق
          صفحه نصب یا اسکریپت‌های مدیریتی انجام دهید.
        </p>
      </div>
    </main>
  );
}
