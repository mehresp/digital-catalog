'use client';

import { useEffect, useState } from 'react';
import NotFoundPage from '@/app/not-found';
import type { PublicCatalogViewModel } from '@/modules/catalog';
import { getTheme } from '@/modules/themes';

type CatalogLoadState =
  | { status: 'loading' }
  | { status: 'ready'; catalog: PublicCatalogViewModel }
  | { status: 'not-found' }
  | { status: 'error' };

export function PublicCatalogClient() {
  const [state, setState] = useState<CatalogLoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const match = window.location.pathname.match(/^\/c\/([^/]+)/);
    const rawSlug = match?.[1] ?? '';
    let slug = '';
    try {
      slug = decodeURIComponent(rawSlug).trim();
    } catch {
      slug = '';
    }

    if (!slug || slug === '__slug__') {
      document.title = 'کاتالوگ پیدا نشد';
      setState({ status: 'not-found' });
      return;
    }

    async function loadCatalog(targetSlug: string) {
      try {
        const res = await fetch(`/api/public/catalog/${encodeURIComponent(targetSlug)}`, {
          cache: 'no-store',
        });

        if (cancelled) return;

        if (res.status === 404) {
          document.title = 'کاتالوگ پیدا نشد';
          setState({ status: 'not-found' });
          return;
        }

        if (!res.ok) {
          setState({ status: 'error' });
          return;
        }

        const payload = (await res.json()) as { data?: PublicCatalogViewModel };
        if (!payload?.data) {
          setState({ status: 'not-found' });
          return;
        }

        const catalog = payload.data;
        document.title = `${catalog.business.name} | کاتالوگ دیجیتال`;

        let metaDesc = document.querySelector('meta[name="description"]');
        if (!metaDesc) {
          metaDesc = document.createElement('meta');
          metaDesc.setAttribute('name', 'description');
          document.head.appendChild(metaDesc);
        }
        metaDesc.setAttribute(
          'content',
          `مشاهده فهرست محصولات و قیمت‌های به‌روز ${catalog.business.name}`,
        );

        setState({ status: 'ready', catalog });
      } catch {
        if (!cancelled) {
          setState({ status: 'error' });
        }
      }
    }

    void loadCatalog(slug);
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return (
      <div className="min-h-screen bg-[#060913] bg-tech-grid-dark text-slate-100">
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-l from-transparent via-blue-500 to-transparent"
        />
        <header className="border-b border-slate-800/90 bg-[#080d1a]/80">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-6 sm:px-6 sm:py-8">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 animate-pulse rounded-2xl border border-slate-800 bg-slate-800/70" />
              <div className="space-y-2.5">
                <div className="h-4 w-28 animate-pulse rounded-full bg-blue-500/20" />
                <div className="h-7 w-48 animate-pulse rounded-lg bg-slate-800/80 sm:w-64" />
              </div>
            </div>
            <div className="hidden gap-2.5 sm:flex">
              <div className="h-10 w-28 animate-pulse rounded-xl bg-slate-800/80" />
              <div className="h-10 w-28 animate-pulse rounded-xl bg-blue-600/25" />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          <div className="h-14 w-full animate-pulse rounded-2xl border border-slate-800/80 bg-[#0b1222]/80" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0c1324]/80"
              >
                <div className="aspect-square w-full animate-pulse bg-slate-800/40" />
                <div className="space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-slate-800/80" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-800/60" />
                  <div className="h-9 w-1/2 animate-pulse rounded-xl bg-blue-500/15" />
                </div>
              </div>
            ))}
          </div>
          <p className="sr-only">در حال بارگذاری کاتالوگ...</p>
        </main>
      </div>
    );
  }

  if (state.status === 'not-found') {
    return <NotFoundPage />;
  }

  if (state.status === 'error') {
    return (
      <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#060913] bg-tech-grid-dark px-6 text-center text-slate-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(37,99,235,0.22),transparent_75%)]"
        />
        <div className="relative w-full max-w-md rounded-3xl border border-slate-800 bg-[#0b1222]/90 p-8 shadow-2xl backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/12 text-rose-300">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h1 className="text-xl font-extrabold text-white">خطا در دریافت اطلاعات کاتالوگ</h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
            ارتباط با سرور برقرار نشد. لطفاً صفحه را مجدداً بارگذاری کنید.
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

  const theme = getTheme(state.catalog.themeId);
  const ThemeComponent = theme.Component;
  return <ThemeComponent catalog={state.catalog} />;
}
